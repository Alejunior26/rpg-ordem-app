import { supabase } from "../lib/supabase";

export async function cleanupDeletedCampaignUploads() {
  let previousNames = "";
  for (;;) {
    const { data, error } = await supabase.rpc("asa_deleted_campaign_uploads");
    if (error) throw error;
    if (!data?.length) return;

    const names = JSON.stringify(data);
    if (names === previousNames) throw new Error("Os arquivos excluídos ainda estão no armazenamento.");
    previousNames = names;

    const buckets = new Set(data.map(file => file.bucket_id));
    await Promise.all([...buckets].map(async bucket => {
      const paths = data.filter(file => file.bucket_id === bucket).map(file => file.name);
      const result = await supabase.storage.from(bucket).remove(paths);
      if (result.error) throw result.error;
    }));
  }
}
