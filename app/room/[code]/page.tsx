import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import RoomClient from "./RoomClient";

export default async function RoomPage(props: { params: Promise<{ code: string }> }) {
  const params = await props.params;
  const code = params.code;
  const supabase = await createClient();

  const { data: room, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("code", code)
    .single();

  if (error || !room) {
    return notFound();
  }

  return <RoomClient initialRoom={room} />;
}
