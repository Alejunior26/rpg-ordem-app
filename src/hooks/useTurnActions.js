import { useEffect, useRef, useState } from "react";
import { budget, execution, plan, walk } from "../domain/turnActions";

import { ritualDealsDamage } from "../domain/ritualDamage";

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
}

export function useTurnActions({scene, id, round, own, abilities, effects, speed, pending, client, missionId, resetAt}) {
  const storage = "asa:turn:" + id;
  const key = scene + ":" + round;
  const [record, setRecord] = useState(() => read(storage));
  const lock = useRef(false);
  const [working, setWorking] = useState(false);
  const remote = !!(client && missionId && resetAt);
  const staged = useRef(null);
  const [notice, warn] = useState("");
  const current = record.storage === storage ? record : read(storage);
  const state = current.key === key && !!current.remote === remote ? current : remote ? {} : current.scene === scene ? {temporalRound:current.temporalRound} : {};
  const pool = budget(round, abilities, effects, state);
  const check = (kind, ritual) => plan(pool, state, kind, ritual);
  const revision = state.revision || 0;
  const active = useRef();
  active.current = own ? storage + key : null;
  async function request(op, extra={}) {
    const {data,error} = await client.rpc("asa_turn_budget", {
      p_mission_id:missionId,p_character_id:id,p_round:round,p_reset_at:resetAt,p_op:op,...extra,
    });
    if (error || !data) throw error || new Error("Sem resposta");
    return data;
  }
  function publish(data) {
    if (active.current !== storage + key) return;
    const next = {...data.state,revision:data.revision,storage,key,scene,remote:true};
    setRecord(old => old.key === key && old.storage === storage && old.remote && old.revision >= data.revision ? old : next);
  }
  useEffect(()=>{
    warn("");
    if (!own) return;
    let stopped=false;
    async function refresh() {
      if (lock.current || document.hidden) return;
      if (!remote) { setRecord(read(storage)); return; }
      try {
        const result = await request("read");
        if (!stopped && !lock.current) {
          publish(result);
          warn(old => old.startsWith("Falha ao sincronizar") ? "" : old);
        }
      } catch {
        if (!stopped) warn("Falha ao sincronizar ações. Confira a conexão.");
      }
    }
    refresh();
    const timer = remote && setInterval(refresh,5000);
    window.addEventListener("focus",refresh);
    window.addEventListener("storage",refreshLocal);
    function refreshLocal(e) { if (e.key === storage) refresh(); }
    return ()=>{ stopped=true; clearInterval(timer); window.removeEventListener("focus",refresh); window.removeEventListener("storage",refreshLocal); };
  },[own,storage,key,remote,resetAt]);
  function commit(patch, message) {
    if (!own) return;
    if (!Object.keys(patch).length) { warn(message); return; }
    if (remote) {
      if (!lock.current) return run(()=>commit(patch,message));
      staged.current = {...(staged.current || state),...patch,message};
      return;
    }
    const latest = read(storage);
    const next = {...(latest.key === key ? latest : state), ...patch, key, storage, scene, message};
    try { localStorage.setItem(storage, JSON.stringify(next)); } catch { /* Session only */ }
    setRecord(next);
  }
  async function run(task) {
    if (pending || lock.current) return false;
    lock.current = true;
    setWorking(true);
    warn("");
    staged.current=null;
    try {
      if (!remote || !own) return await task();
      const lease = await request("acquire",{p_revision:revision});
      if (!lease.ticket) {
        publish(lease);
        warn("Outra aba usou ou está usando o turno. Confira as ações disponíveis.");
        return false;
      }
      try {
        if (active.current !== storage + key || (!state.remote && lease.state.temporalRound)) {
          publish(lease);
          return false;
        }
        return await task();
      }
      finally {
        const payload = staged.current && {...staged.current,storage:undefined,key:undefined,scene:undefined,remote:undefined,revision:undefined};
        const finish = () => request("finish",{p_ticket:lease.ticket,p_revision:revision,p_state:payload});
        publish(await finish().catch(finish));
      }
    } catch {
      warn("Ação não confirmada. Confira a conexão e o resultado antes de repetir.");
      return false;
    }
    finally { lock.current = false; setWorking(false); }
  }
  function cast(ritual, form, context, choice) {
    const kind = execution(ritual, form, context, choice);
    const result = check(kind, true);
    return {
      error: own ? result.error : "",
      confirm(cost, target, draft) {
        const targets = [target, ...(draft?.targets || [])].filter(t => t?.startsWith("enemy:"));
        const receipt = {name:ritual.nome, targets, hit:[], cost, kind,
          damage:ritualDealsDamage(ritual.nome,form,draft?.mode)};
        commit({used:result.used, quickened:state.quickened || context.quickened, casts:[...(state.casts || []), receipt]},
          ritual.nome + " · " + cost + " PE gastos · " + kind);
      },
    };
  }
  function move(token, pos, save) {
    if (!own) return save();
    const meters = Math.hypot(token.x-pos.x, token.y-pos.y)*1.5;
    const result = walk(pool, state, meters, speed);
    if (pending || lock.current) return false;
    if (result.error) { commit({}, result.error); return false; }
    return run(async () => {
      if (!await save()) return false;
      commit(result, result.remaining.toLocaleString("pt-BR",{maximumFractionDigits:1}) + " m restantes neste movimento");
      return true;
    });
  }
  return {state:notice ? {...state,message:notice} : state, check, cast, commit, move, run, own, busy:pending || working,
    locked:()=>lock.current, available:check("livre").available};
}
