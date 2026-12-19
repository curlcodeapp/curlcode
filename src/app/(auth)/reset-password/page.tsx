import { ResetPasswordForm } from '../login/AuthForms';

export default function ResetPasswordPage() {
  return (
    <main className="alerith-shell alerith-main">
      <h1 className="alerith-title mb-5">
        Choose a <em>new password.</em>
      </h1>
      <ResetPasswordForm />
    </main>
  );
}
