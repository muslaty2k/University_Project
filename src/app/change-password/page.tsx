import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import ChangePasswordForm from "./ChangePasswordForm";

export default async function ChangePasswordPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <h1 className="text-lg font-bold text-slate-900 mb-1">Change Password</h1>
        <p className="text-sm text-slate-500 mb-5">
          {session.mustChangePassword
            ? "For security, you must set a new password before continuing."
            : `Signed in as ${session.name} (${session.email}).`}
        </p>
        <ChangePasswordForm />
      </div>
    </div>
  );
}
