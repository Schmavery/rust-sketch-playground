import test from'node:test';import assert from'node:assert/strict';import{parseTypeInfo,typeAt,displayType}from'../src/type-info.mjs';import{transform}from'../src/transform.mjs';import{examples}from'../src/examples.mjs';
test('maps Unicode scalar columns to UTF-16 and ignores generated spans',()=>{
 const generated='let café = 1;\nINJECTED\n',mapping=[{from:0,to:14,sourceFrom:0}];
 const dump=`Thir {
    exprs: [
        Expr {
            kind: VarRef {
                id: LocalVarId(1),
            },
            ty: u32,
            temp_scope_id: 1,
            span: /work/sketch.rs:1:5: 1:9 (#0),
        },
        Expr {
            kind: Literal {},
            ty: i32,
            temp_scope_id: 1,
            span: /work/sketch.rs:2:1: 2:9 (#0),
        },
    ],
}`;
 const ranges=parseTypeInfo(dump,generated,mapping);assert.equal(ranges.length,1);assert.equal(typeAt(ranges,4,8),'u32');assert.equal(typeAt(ranges,15,18),null);
});
test('prefers actual variable types to compiler-inserted borrows',()=>{
 const expr=(kind,type)=>`        Expr {\n            kind: ${kind} {\n            },\n            ty: ${type},\n            span: /work/sketch.rs:1:1: 1:9 (#0),\n        },`;
 const ranges=parseTypeInfo(expr('Borrow',"&'{erased} mut macroquad::math::Vec2")+'\n'+expr('VarRef','macroquad::math::Vec2'),'position',[{from:0,to:8,sourceFrom:0}]);assert.equal(typeAt(ranges,0,8),'Vec2');
});
test('source map excludes injected captures and maps original identifiers after edits',()=>{
 const source=examples['Bouncing ball'],g=transform(source,'');const position=source.indexOf('position +=');const segment=g.mapping.find(m=>m.sourceFrom<=position&&m.sourceFrom+m.to-m.from>position);assert.ok(segment);const mapped=segment.from+position-segment.sourceFrom;assert.equal(g.source.slice(mapped,mapped+8),'position');assert.equal(g.mapping.some(m=>g.source.slice(m.from,m.to).includes('__live::Capture')),false);
});
test('formats function item types without exposing internal definition IDs',()=>{assert.equal(displayType('FnDef( DefId(20:4 ~ macroquad[abcd]::shapes::draw_circle), [], ),'),'fn macroquad::shapes::draw_circle')});
