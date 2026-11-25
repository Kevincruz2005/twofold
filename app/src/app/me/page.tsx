import { redirect } from "next/navigation";

/** The dashboard used to live here; old links keep working. */
export default function Me() {
  redirect("/dashboard");
}
