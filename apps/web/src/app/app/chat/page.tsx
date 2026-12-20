import { redirectStaffFromMemberPortal } from "@/lib/server-guards";
import ChatClient from "@/components/portal/ChatClient";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  await redirectStaffFromMemberPortal();
  return <ChatClient />;
}
