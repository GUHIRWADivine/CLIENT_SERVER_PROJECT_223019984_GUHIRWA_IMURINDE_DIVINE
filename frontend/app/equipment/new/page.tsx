"use client";
import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { useRouter } from "next/navigation";

export default function NewEquipment() {
  const [form,setForm]=useState({name:"",category:"",description:"",daily_rate:"",location:"",image_url:""});
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false); const router=useRouter();
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{await api("/equipment/",{method:"POST",body:JSON.stringify({...form,daily_rate:Number(form.daily_rate)})});router.push("/");}catch(e){setError(e instanceof Error?e.message:"Could not save equipment.");}finally{setBusy(false);}}
  return <main className="container max-w-2xl py-10"><div className="card"><h1 className="text-2xl font-bold">List farm equipment</h1><form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
    {([["name","Equipment name"],["category","Category"],["daily_rate","Daily rate"],["location","Location"],["image_url","Image URL"]] as const).map(([key,label])=><label className="text-sm font-medium" key={key}>{label}<input className="field mt-1" required={key==="name"||key==="daily_rate"} type={key==="daily_rate"?"number":key==="image_url"?"url":"text"} min={key==="daily_rate"?"0.01":undefined} step={key==="daily_rate"?"0.01":undefined} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
    <label className="text-sm font-medium sm:col-span-2">Description<textarea className="field mt-1" rows={4} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
    {error&&<p className="text-sm text-red-700 sm:col-span-2">{error}</p>}<button className="btn sm:col-span-2" disabled={busy}>{busy?"Saving…":"Publish equipment"}</button>
  </form></div></main>;
}
