import Workspace from "../components/Workspace";
export const dynamic = "force-dynamic";
export default function Page() {
  return <Workspace live={!!process.env.OPENAI_API_KEY} />;
}
