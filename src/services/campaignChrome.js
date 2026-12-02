import { supabase } from "../lib/supabase";

export async function saveCampaignChrome(row, gear, san, note) {
  const { data, error } = await supabase.rpc("asa_manage_character_chrome", {
    p_character_id: row.id, p_mission_id: row.mission_id, p_expected_revision: row.revision,
    p_gear: gear, p_san: san, p_note: note,
  });
  if (error?.code === "PGRST202") throw new Error("O banco conectado ainda não recebeu a atualização do cromo.");
  if (error?.code === "42501") throw new Error("Sua conta precisa ter acesso de mestre à campanha desta ficha.");
  if (error?.code === "40001") throw new Error("A ficha mudou. Aguarde a sincronização e tente novamente.");
  if (error || !data) throw new Error("Não foi possível salvar o cromo nesta ficha.");
  return data;
}
