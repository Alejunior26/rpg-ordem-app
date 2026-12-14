import { useRef, useState } from "react";
import { budget, execution, plan, walk } from "../domain/turnActions";

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
}

// PE belongs to the server. Only the tabletop's action counters live in this browser.
export function useTurnActions({scene, id, round, own, abilities, effects, speed, pending}) {
  const storage = "asa:turn:" + id;
  const key = scene + ":" + round;
  const [record, setRecord] = useState(() => read(storage));
  const lock = useRef(false);
  const [working, setWorking] = useState(false);
  const current = record.storage === storage ? record : read(storage);
  const state = current.key === key ? current : current.scene === scene ? {temporalRound:current.temporalRound} : {};
  const pool = budget(round, abilities, effects, state);
  const check = (kind, ritual) => plan(pool, state, kind, ritual);
  function commit(patch, message) {
    if (!own) return;
    const latest = read(storage);
    const next = {...(latest.key === key ? latest : state), ...patch, key, storage, scene, message};
    try { localStorage.setItem(storage, JSON.stringify(next)); } catch { /* Session only */ }
    setRecord(next);
  }
  async function run(task) {
    if (pending || lock.current) return false;
    lock.current = true;
    setWorking(true);
    try { return await task(); }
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
          damage:/\bdanos?\b/i.test([ritual.desc, ritual[form]?.desc].join(" "))};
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
  return {state, check, cast, commit, move, run, own, busy:pending || working,
    locked:()=>lock.current, available:check("livre").available};
}
