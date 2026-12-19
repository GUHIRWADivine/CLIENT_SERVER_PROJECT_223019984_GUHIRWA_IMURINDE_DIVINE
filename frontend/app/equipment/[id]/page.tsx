"use client";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import type { Equipment } from "@/types";
import { addDays, format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval, isBefore, startOfDay } from "date-fns";

type Availability={equipment:number;booked_ranges:{start_date:string;end_date:string}[]};
export default function EquipmentDetail(){
 const params=useParams<{id:string}>(); const [item,setItem]=useState<Equipment|null>(null);
 const validEquipmentId=/^\d+$/.test(params.id);
 const [ranges,setRanges]=useState<Availability["booked_ranges"]>([]);
 const [month,setMonth]=useState(startOfMonth(new Date())); const [start,setStart]=useState(""); const [end,setEnd]=useState("");
 const [loading,setLoading]=useState(true); const [error,setError]=useState(""); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false);
 useEffect(()=>{if(!validEquipmentId){setError("Invalid equipment ID. Open a valid equipment listing.");setLoading(false);return;}api<Equipment>(`/equipment/${params.id}/`).then(setItem).catch(e=>setError(e.message)).finally(()=>setLoading(false));},[params.id,validEquipmentId]);
 useEffect(()=>{if(!validEquipmentId)return;const from=format(startOfMonth(month),"yyyy-MM-dd"),to=format(endOfMonth(month),"yyyy-MM-dd");api<Availability>(`/equipment/${params.id}/availability/?start=${from}&end=${to}`).then(d=>setRanges(d.booked_ranges)).catch(()=>setRanges([]));},[params.id,month,validEquipmentId]);
 const days=useMemo(()=>eachDayOfInterval({start:startOfMonth(month),end:endOfMonth(month)}),[month]);
 function booked(day:Date){const key=format(day,"yyyy-MM-dd");return ranges.some(r=>key>=r.start_date&&key<=r.end_date);}
 async function book(){setBusy(true);setMessage("");try{await api("/rentals/",{method:"POST",body:JSON.stringify({equipment:Number(params.id),start_date:start,end_date:end})});setMessage("Booking request created successfully.");const d=await api<Availability>(`/equipment/${params.id}/availability/?start=${format(startOfMonth(month),"yyyy-MM-dd")}&end=${format(endOfMonth(month),"yyyy-MM-dd")}`);setRanges(d.booked_ranges);}catch(e){setMessage(e instanceof Error?e.message:"Booking failed.");}finally{setBusy(false);}}
 if(loading)return <main className="container py-10">Loading equipment…</main>;
 if(error||!item)return <main className="container py-10"><p className="card text-red-700">{error||"Equipment not found."}</p></main>;
 return <main className="container grid gap-6 py-10 lg:grid-cols-2">
  <section className="card"><div className="flex h-56 items-center justify-center rounded-xl bg-green-50 text-7xl">🚜</div><p className="mt-5 text-sm uppercase text-green-700">{item.category}</p><h1 className="mt-1 text-3xl font-bold">{item.name}</h1><p className="mt-3 text-slate-600">{item.description||"Reliable farm equipment available for rental."}</p><p className="mt-4 text-xl font-bold">${item.daily_rate}<span className="text-sm font-normal text-slate-500"> / day</span></p><p className="mt-2 text-sm text-slate-500">{item.location}</p></section>
  <section className="card"><h2 className="text-xl font-bold">Availability calendar</h2><p className="mt-1 text-sm text-slate-500">Grey days are booked. Select your preferred dates below.</p>
   <div className="mt-4 flex items-center justify-between"><button className="btn-secondary" onClick={()=>setMonth(addDays(month,-30))}>←</button><b>{format(month,"MMMM yyyy")}</b><button className="btn-secondary" onClick={()=>setMonth(addDays(month,30))}>→</button></div>
   <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs">{["Su","Mo","Tu","We","Th","Fr","Sa"].map(d=><b key={d} className="p-2">{d}</b>)}{Array.from({length:startOfMonth(month).getDay()}).map((_,i)=><span key={`blank${i}`}/>)}{days.map(day=>{const isBooked=booked(day),past=isBefore(day,startOfDay(new Date()));return <span key={day.toISOString()} title={isBooked?"Booked":past?"Past":"Available"} className={`rounded p-2 text-sm ${isBooked||past?"bg-slate-200 text-slate-400 line-through":"bg-green-50 text-green-800"}`}>{format(day,"d")}</span>})}</div>
   <div className="mt-3 flex gap-4 text-xs"><span>🟩 Available</span><span>⬜ Booked / past</span></div>
   <div className="mt-6 space-y-3"><h3 className="font-semibold">Book this equipment</h3><label className="block text-sm">Start date<input className="field mt-1" type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label className="block text-sm">End date (inclusive)<input className="field mt-1" type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label><button className="btn w-full" disabled={busy||!start||!end||end<=start} onClick={book}>{busy?"Booking…":"Request booking"}</button>{message&&<p role="status" className="text-sm text-green-800">{message}</p>}</div>
  </section>
 </main>;
}
