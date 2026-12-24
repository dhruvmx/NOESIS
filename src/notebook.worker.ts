import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";
import { QuickJSFFI } from "@jitl/quickjs-singlefile-browser-release-sync/ffi";
import loader from "@jitl/quickjs-singlefile-browser-release-sync/emscripten-module";
import { type Output, type Payload } from "./notebookModel";
import { limits } from "./runnerLimits";

// Only static helper code enters the guest bootstrap. The dataset is a JSON
// string passed via a handle. No host object is exposed to guest JavaScript.
const bootstrap = String.raw`
"use strict";
const {rows,fields}=JSON.parse(__input);
delete globalThis.__input;
for(const row of rows) Object.freeze(row);
for(const field of fields) Object.freeze(field);
Object.freeze(rows);
Object.freeze(fields);
delete globalThis.Date;
delete globalThis.performance;
Math.random=(()=>{
  let state=__seed;
  delete globalThis.__seed;
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
})();
function index(key){
 if(typeof key!=="string"||!/^[A-T]$/.test(key)||!fields[key.charCodeAt(0)-65]) throw Error("Choose a field letter in this dataset.");
 return key.charCodeAt(0)-65;
}
function unit(key){return fields[index(key)].unit;}
function numbers(key){const i=index(key);return rows.map(r=>r[i]).filter(Number.isFinite);}
function mean(list){if(!list.length)throw Error("No numeric observations.");return list.reduce((a,b)=>a+b,0)/list.length;}
function groups(group,key){
 const j=index(group),k=index(key),map=new Map();
 for(const row of rows){
  if(row[j]===null||!Number.isFinite(row[k]))continue;
  const name=String(row[j]);
  if(!map.has(name))map.set(name,[]);
  map.get(name).push(row[k]);
 }
 return map;
}
const print=(sink=>value=>sink(String(value).slice(0,201)))(__print);
const emit=(sink=>(label,value,unit="")=>{
 if(!Number.isFinite(value))throw Error("Emit a finite numeric value.");
 sink(String(label).slice(0,101),value,String(unit).slice(0,25));
})(__emit);
delete globalThis.__emit;
delete globalThis.__print;
`;
const fresh = (): Output => ({ values: [], logs: [], clipped: false });
self.onmessage = async ({ data }: { data: Payload }) => {
  self.onmessage = null;
  let cell = 0;
  const outputs: Output[] = [];
  try {
    const engine = await newQuickJSWASMModuleFromVariant({
      type: "sync",
      importFFI: async () => QuickJSFFI,
      importModuleLoader: async () => loader,
    });
    const runtime = engine.newRuntime();
    runtime.setMemoryLimit(limits.heap);
    runtime.setMaxStackSize(limits.stack);
    const stopAt = performance.now() + limits.time;
    runtime.setInterruptHandler(() => performance.now() >= stopAt);
    const vm = runtime.newContext();
    let target = fresh();
    function bind(name: string, h: ReturnType<typeof vm.newString>) {
      vm.setProp(vm.global, name, h);
      h.dispose();
    }
    bind("__input", vm.newString(data.input));
    bind("__seed", vm.newNumber(data.seed));
    bind(
      "__print",
      vm.newFunction("__print", (v) => {
        if (target.logs.length >= limits.logs) {
          target.clipped = true;
          return;
        }
        const s = vm.getString(v);
        target.logs.push(s.slice(0, 200));
        if (s.length > 200) target.clipped = true;
      }),
    );
    bind(
      "__emit",
      vm.newFunction("__emit", (label, value, unit) => {
        if (target.values.length >= limits.results) {
          target.clipped = true;
          return;
        }
        const name = vm.getString(label),
          u = vm.getString(unit);
        target.values.push({
          label: name.slice(0, 100) || "Value",
          value: vm.getNumber(value),
          unit: u.slice(0, 24),
        });
        if (name.length > 100 || u.length > 24) target.clipped = true;
      }),
    );
    function evaluate(source: string) {
      const result = vm.evalCode(source, "cell-" + cell + ".js", {
        type: "global",
      });
      if (result.error) {
        let message = "The cell failed.";
        try {
          message = vm.getString(result.error).slice(0, 300);
        } finally {
          result.error.dispose();
        }
        if (performance.now() >= stopAt || /interrupted/i.test(message))
          message = "Time limit reached. Use a shorter calculation.";
        if (/out of memory/i.test(message))
          message = "Memory limit reached. Use smaller arrays.";
        throw Error(message);
      }
      result.value.dispose();
    }
    try {
      evaluate(bootstrap);
      for (const code of data.cells) {
        target = fresh();
        cell++;
        outputs.push(target);
        self.postMessage({ cell });
        evaluate(code);
      }
    } finally {
      vm.dispose();
      runtime.dispose();
    }
    self.postMessage({ outputs });
  } catch (e) {
    self.postMessage({
      cell,
      error: String(
        (e as Error).message || "Runtime failed. Try a smaller calculation.",
      ).slice(0, 320),
      outputs,
    });
  }
};
