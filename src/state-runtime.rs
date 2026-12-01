#[allow(dead_code)]
mod __live {
    use std::marker::PhantomData;
    #[link(wasm_import_module = "env")]
    unsafe extern "C" {
        fn live_init(n:*const u8,nl:usize,s:*const u8,sl:usize,i:*const u8,il:usize,o:*mut u8,ol:usize)->i32;
        fn live_frame();
        fn live_save(n:*const u8,nl:usize,b:*const u8,bl:usize,v:*const u8,vl:usize);
    }
    pub fn frame_ready(){unsafe{live_frame()}}
    pub struct Reader<'a>(pub &'a [u8]);
    impl<'a> Reader<'a> { pub fn take(&mut self,n:usize)->Option<&'a[u8]>{ if n>self.0.len(){return None} let(a,b)=self.0.split_at(n);self.0=b;Some(a) } }
    pub trait Serial:Sized {
        fn schema()->Option<String>;
        fn put(&self,out:&mut Vec<u8>)->Option<()>;
        fn get(r:&mut Reader)->Option<Self>;
        fn view(&self)->Option<String>;
    }
    pub struct Codec<T>(pub PhantomData<T>);
    pub trait Lookup<T> {
        fn schema(self)->Option<String>;
        fn put(self,v:&T,out:&mut Vec<u8>)->Option<()>;
        fn get(self,r:&mut Reader)->Option<T>;
        fn view(self,v:&T)->Option<String>;
    }
    impl<T> Lookup<T> for &Codec<T> {
        fn schema(self)->Option<String>{None}
        fn put(self,_:&T,_:&mut Vec<u8>)->Option<()>{None}
        fn get(self,_:&mut Reader)->Option<T>{None}
        fn view(self,_:&T)->Option<String>{None}
    }
    impl<T:Serial> Lookup<T> for &&Codec<T> {
        fn schema(self)->Option<String>{T::schema()}
        fn put(self,v:&T,o:&mut Vec<u8>)->Option<()>{v.put(o)}
        fn get(self,r:&mut Reader)->Option<T>{T::get(r)}
        fn view(self,v:&T)->Option<String>{v.view()}
    }
    pub struct Capture<'a,T>(pub &'a T);
    pub trait Slot<T> {fn restore(self,name:&str)->Option<T>;fn save(self,name:&str);}
    fn register(name:&str,schema:&str,initial:&[u8])->Option<Vec<u8>> {
        let n=unsafe{live_init(name.as_ptr(),name.len(),schema.as_ptr(),schema.len(),initial.as_ptr(),initial.len(),std::ptr::null_mut(),0)};
        if n<0 || n>4_000_000{return None}
        let mut bytes=vec![0;n as usize];
        let copied=unsafe{live_init(name.as_ptr(),name.len(),schema.as_ptr(),schema.len(),initial.as_ptr(),initial.len(),bytes.as_mut_ptr(),bytes.len())};
        if copied!=n{return None} Some(bytes)
    }
    impl<T> Slot<T> for &Capture<'_,T> {
        fn restore(self,name:&str)->Option<T>{register(name,&format!("transient:{}",std::any::type_name::<T>()),&[]);None}
        fn save(self,_:&str){}
    }
    impl<T:Serial> Slot<T> for &&Capture<'_,T> {
        fn restore(self,name:&str)->Option<T>{
            let Some(schema)=T::schema() else {register(name,&format!("transient:{}",std::any::type_name::<T>()),&[]);return None};
            let mut initial=Vec::new();self.0.put(&mut initial)?;
            let bytes=register(name,&schema,&initial)?;
            let mut reader=Reader(&bytes);let value=T::get(&mut reader)?;
            if !reader.0.is_empty(){return None} Some(value)
        }
        fn save(self,name:&str){
            if T::schema().is_none(){return}
            let mut bytes=Vec::new();if self.0.put(&mut bytes).is_none() || bytes.len()>4_000_000{return}
            let view=self.0.view().unwrap_or_else(||std::any::type_name::<T>().into());
            unsafe{live_save(name.as_ptr(),name.len(),bytes.as_ptr(),bytes.len(),view.as_ptr(),view.len())}
        }
    }
    macro_rules! number {($($t:ty),*)=>{$(impl Serial for $t {
        fn schema()->Option<String>{Some(stringify!($t).into())}
        fn put(&self,o:&mut Vec<u8>)->Option<()>{o.extend_from_slice(&self.to_le_bytes());Some(())}
        fn get(r:&mut Reader)->Option<Self>{Some(<$t>::from_le_bytes(r.take(std::mem::size_of::<$t>())?.try_into().ok()?))}
        fn view(&self)->Option<String>{Some(format!("{:?}",self))}
    })*}}
    number!(f32,f64,u8,u16,u32,u64,i8,i16,i32,i64,usize,isize);
    impl Serial for bool {
        fn schema()->Option<String>{Some("bool".into())}
        fn put(&self,o:&mut Vec<u8>)->Option<()>{o.push(*self as u8);Some(())}
        fn get(r:&mut Reader)->Option<Self>{match r.take(1)?[0]{0=>Some(false),1=>Some(true),_=>None}}
        fn view(&self)->Option<String>{Some(self.to_string())}
    }
    impl Serial for String {
        fn schema()->Option<String>{Some("String".into())}
        fn put(&self,o:&mut Vec<u8>)->Option<()>{(self.len() as u32).put(o)?;o.extend_from_slice(self.as_bytes());Some(())}
        fn get(r:&mut Reader)->Option<Self>{let n=u32::get(r)? as usize;String::from_utf8(r.take(n)?.to_vec()).ok()}
        fn view(&self)->Option<String>{Some(format!("{:?}",self))}
    }
    impl<T:Serial> Serial for Vec<T> {
        fn schema()->Option<String>{Some(format!("Vec<{}>",T::schema()?))}
        fn put(&self,o:&mut Vec<u8>)->Option<()>{(self.len() as u32).put(o)?;for v in self{v.put(o)?}Some(())}
        fn get(r:&mut Reader)->Option<Self>{let n=u32::get(r)? as usize;if n>100_000{return None}let mut v=Vec::with_capacity(n);for _ in 0..n{v.push(T::get(r)?)}Some(v)}
        fn view(&self)->Option<String>{Some(format!("[{}]",self.iter().take(8).filter_map(|v|v.view()).collect::<Vec<_>>().join(", ")))}
    }
    impl<T:Serial> Serial for Option<T> {
        fn schema()->Option<String>{Some(format!("Option<{}>",T::schema()?))}
        fn put(&self,o:&mut Vec<u8>)->Option<()>{self.is_some().put(o)?;if let Some(v)=self{v.put(o)?}Some(())}
        fn get(r:&mut Reader)->Option<Self>{if bool::get(r)?{Some(Some(T::get(r)?))}else{Some(None)}}
        fn view(&self)->Option<String>{Some(match self{Some(v)=>format!("Some({})",v.view()?),None=>"None".into()})}
    }
    impl<T:Serial,const N:usize> Serial for [T;N] {
        fn schema()->Option<String>{Some(format!("[{};{}]",T::schema()?,N))}
        fn put(&self,o:&mut Vec<u8>)->Option<()>{for v in self{v.put(o)?}Some(())}
        fn get(r:&mut Reader)->Option<Self>{let mut v=Vec::with_capacity(N);for _ in 0..N{v.push(T::get(r)?)}v.try_into().ok()}
        fn view(&self)->Option<String>{Some(format!("[{}]",self.iter().take(8).filter_map(|v|v.view()).collect::<Vec<_>>().join(", ")))}
    }
    impl<A:Serial,B:Serial> Serial for (A,B) {
        fn schema()->Option<String>{Some(format!("({}, {})",A::schema()?,B::schema()?))}
        fn put(&self,o:&mut Vec<u8>)->Option<()>{self.0.put(o)?;self.1.put(o)}
        fn get(r:&mut Reader)->Option<Self>{Some((A::get(r)?,B::get(r)?))}
        fn view(&self)->Option<String>{Some(format!("({}, {})",self.0.view()?,self.1.view()?))}
    }
    impl Serial for macroquad::math::Vec2 {
        fn schema()->Option<String>{Some("Vec2(f32,f32)".into())}
        fn put(&self,o:&mut Vec<u8>)->Option<()>{self.x.put(o)?;self.y.put(o)}
        fn get(r:&mut Reader)->Option<Self>{Some(Self::new(f32::get(r)?,f32::get(r)?))}
        fn view(&self)->Option<String>{Some(format!("({:.1}, {:.1})",self.x,self.y))}
    }
    impl Serial for macroquad::color::Color {
        fn schema()->Option<String>{Some("Color(f32,f32,f32,f32)".into())}
        fn put(&self,o:&mut Vec<u8>)->Option<()>{self.r.put(o)?;self.g.put(o)?;self.b.put(o)?;self.a.put(o)}
        fn get(r:&mut Reader)->Option<Self>{Some(Self::new(f32::get(r)?,f32::get(r)?,f32::get(r)?,f32::get(r)?))}
        fn view(&self)->Option<String>{Some(format!("rgba({:.2}, {:.2}, {:.2}, {:.2})",self.r,self.g,self.b,self.a))}
    }
}
