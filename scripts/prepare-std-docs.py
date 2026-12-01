"""Extract the installed toolchain's rustdoc into the panel's safe text model."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
import json,re
root=Path('/Users/amorin/.rustup/toolchains/1.98.1-aarch64-apple-darwin/share/doc/rust/html/std')
class Node:
 def __init__(self,tag='',attrs=()): self.tag=tag;self.attrs=dict(attrs);self.children=[]
 def all(self):
  yield self
  for c in self.children:
   if isinstance(c,Node): yield from c.all()
 def text(self): return ''.join(c.text() if isinstance(c,Node) else c for c in self.children)
class Parser(HTMLParser):
 def __init__(self,source):
  super().__init__(convert_charrefs=True);self.root=Node();self.stack=[self.root];self.feed(source)
 def handle_starttag(self,tag,attrs):
  n=Node(tag,attrs);self.stack[-1].children.append(n)
  if tag not in ['br','hr','img','input','link','meta','wbr','source']:self.stack.append(n)
 def handle_endtag(self,tag):
  for i in range(len(self.stack)-1,0,-1):
   if self.stack[i].tag==tag:self.stack=self.stack[:i];break
 def handle_data(self,data):self.stack[-1].children.append(data)
def has(n,cls):return cls in n.attrs.get('class','').split()
def markdown(n,base,pre=False):
 if isinstance(n,str):return n
 if has(n,'boring') or has(n,'anchor') or n.tag in ['script','style']:return ''
 if n.tag=='pre':return '\n\n```rust\n'+''.join(markdown(c,base,True) for c in n.children).strip()+'\n```\n\n'
 text=''.join(markdown(c,base,pre) for c in n.children)
 if pre:return text
 if n.tag=='code':return '`'+text+'`'
 if n.tag=='a' and n.attrs.get('href'):return '['+text+']('+urljoin(base,n.attrs['href'])+')'
 if n.tag in ['h1','h2','h3','h4']:return '\n\n### '+text+'\n\n'
 if n.tag=='li':return '\n- '+text
 if n.tag in ['p','div','ul','ol','table']:return '\n\n'+text+'\n\n'
 if n.tag=='br':return '\n'
 return text
def docs(n,base):return re.sub(r'\n{3,}','\n\n',markdown(n,base)).strip()
source=Path('src/hover-types.mjs').read_text();pairs=re.findall(r"(\w+):'([^']+)'",source.split('const standard={',1)[1].split('};',1)[0]);pairs += [(n,'primitive.'+n) for n in ['u8','u16','u32','u64','u128','usize','i8','i16','i32','i64','i128','isize','f32','f64','bool','char','str']]
entries=[]
for name,page in pairs:
 file=root/(page+'.html')
 if not file.exists():continue
 raw=file.read_text();tree=Parser(raw.split('<h2 id="trait-implementations"',1)[0]).root;nodes=list(tree.all());url='https://doc.rust-lang.org/std/'+page+'.html';module='std'+('::'+page.split('/')[0] if '/' in page else '::primitive');path=module+'::'+name
 decl=next((n.text() for n in nodes if has(n,'item-decl')),name)
 top=next((n for n in nodes if has(n,'top-doc')),None);block=next((n for n in top.all() if has(n,'docblock')),None) if top else None
 description=docs(block,url) if block else ''
 if name in ['Option','Result']:
  index=file.parent/'index.html';mt=Parser(index.read_text()).root;mb=next((n for n in mt.all() if has(n,'docblock')),None)
  if mb:description+='\n\n'+docs(mb,urljoin(url,'index.html'))
 kind=page.rsplit('/',1)[-1].split('.')[0]
 entries.append(dict(id='std:'+path,name=name,module=module,kind=kind,signature=decl,docs=description,path=path,externalUrl=url,library='std'))
 seen=set()
 for node in nodes:
  if not has(node,'method-toggle'):continue
  section=next((n for n in node.all() if n.attrs.get('id','').startswith('method.')),None)
  if not section:continue
  method=section.attrs['id'][7:]
  if method in seen:continue
  seen.add(method);sig=next((n.text() for n in section.all() if has(n,'code-header')),method);block=next((n for n in node.all() if has(n,'docblock')),None)
  mp=path+'::'+method;entries.append(dict(id='std:'+mp,name=name+'::'+method,module=module,kind='function',signature=sig,docs=docs(block,url) if block else '',path=mp,externalUrl=url+'#method.'+method,library='std'))
Path('public/stdlib-docs.json').write_text(json.dumps({'version':'1.98.1','entries':entries},separators=(',',':')))
print('Prepared',len(entries),'standard library entries;',Path('public/stdlib-docs.json').stat().st_size,'bytes')
