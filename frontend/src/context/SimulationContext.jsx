import {createContext,useContext,useMemo,useState} from 'react';
const Ctx=createContext(null);
export function SimulationProvider({children}){
 const [latest,setLatest]=useState(()=>{try{return JSON.parse(localStorage.getItem('newswire-latest')||'null')}catch{return null}});
 const [history,setHistory]=useState(()=>{try{return JSON.parse(localStorage.getItem('newswire-history')||'[]')}catch{return []}});
 const save=data=>{setLatest(data);setHistory(old=>{const next=[{id:Date.now(),savedAt:new Date().toISOString(),...data},...old].slice(0,30);localStorage.setItem('newswire-history',JSON.stringify(next));return next});localStorage.setItem('newswire-latest',JSON.stringify(data))};
 const value=useMemo(()=>({latest,history,save,clear:()=>{setLatest(null);setHistory([]);localStorage.removeItem('newswire-latest');localStorage.removeItem('newswire-history')}}),[latest,history]);
 return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export const useSimulation=()=>useContext(Ctx);
