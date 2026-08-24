import LoginForm from "./LoginForm";
import { getSession } from "@/lib/auth";
import { HOME_BY_ROLE } from "@/lib/nav";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(HOME_BY_ROLE[session.role]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <p className="text-slate-300 text-xs font-semibold tracking-[0.2em] uppercase">University of A</p>
          <h1 className="text-2xl font-bold text-white mt-2">Examination Timetable & Monitoring System</h1>
        </div>
        <div className="bg-white rounded-xl shadow-xl p-8">
          <LoginForm />
        </div>
        <p className="text-center text-slate-400 text-xs mt-6">
          Access is by invitation only. Contact the Directorate of Academic Planning if you require login credentials.
        </p>
      </div>
    </div>
  );
}
