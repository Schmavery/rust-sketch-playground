use clif2wasm::{NamedClifFunc, translate_module_multi};
use cranelift_codegen::ir::{self, types, AbiParam, InstBuilder, Signature, UserFuncName};
use cranelift_codegen::isa::CallConv;
use cranelift_frontend::{FunctionBuilder, FunctionBuilderContext};

fn function(name: &str, width: u16, operation: &str) -> ir::Function {
    let ty = ir::Type::int(width).unwrap();
    let mut sig = Signature::new(CallConv::SystemV);
    let input = if width == 64 { types::I64 } else { types::I32 };
    sig.params.push(AbiParam::new(input));
    let extend = matches!(operation, "uextend" | "sextend");
    if !extend { sig.params.push(AbiParam::new(input)); }
    sig.returns.push(AbiParam::new(if extend { types::I32 } else { input }));
    let mut f = ir::Function::with_name_signature(UserFuncName::testcase(name), sig);
    let mut cx = FunctionBuilderContext::new();
    let mut b = FunctionBuilder::new(&mut f, &mut cx);
    let entry = b.create_block();
    b.append_block_params_for_function_params(entry);
    b.switch_to_block(entry);
    let args = b.block_params(entry).to_vec();
    let a = if width < 32 { b.ins().ireduce(ty, args[0]) } else { args[0] };
    let result = if extend {
        let v = if operation == "uextend" { b.ins().uextend(types::I16, a) } else { b.ins().sextend(types::I16, a) };
        b.ins().uextend(types::I32, v)
    } else {
        let c = if width < 32 { b.ins().ireduce(ty, args[1]) } else { args[1] };
        let v = match operation {
            "rotl" => b.ins().rotl(a, c), "rotr" => b.ins().rotr(a, c),
            "ishl" => b.ins().ishl(a, c), "ushr" => b.ins().ushr(a, c), "sshr" => b.ins().sshr(a, c),
            "umulhi" => b.ins().umulhi(a, c), "smulhi" => b.ins().smulhi(a, c), _ => unreachable!(),
        };
        if width < 32 { b.ins().uextend(types::I32, v) } else { v }
    };
    b.ins().return_(&[result]);
    b.seal_all_blocks(); b.finalize(); f
}
fn main() {
    let mut names = vec![];
    let mut functions = vec![];
    for width in [8, 16, 32, 64] {
        for op in ["rotl", "rotr", "ishl", "ushr", "sshr", "umulhi", "smulhi"] {
            if width >= 32 && !op.ends_with("mulhi") { continue; }
            let name = format!("{op}{width}");
            functions.push(function(&name, width, op)); names.push(name);
        }
    }
    for op in ["uextend", "sextend"] {
        names.push(format!("{op}8")); functions.push(function(names.last().unwrap(), 8, op));
    }
    let funcs: Vec<_> = names.iter().zip(&functions).map(|(n,f)| NamedClifFunc::new(n,f)).collect();
    let exports: Vec<_> = names.iter().map(|n|n.as_str()).collect();
    let bytes = translate_module_multi(&funcs, &[], &exports).expect("translate integer regression module");
    std::fs::create_dir_all("artifacts").unwrap();
    std::fs::write("artifacts/integer-regressions.wasm", bytes).unwrap();
    println!("Emitted {} integer regression functions", funcs.len());
}
