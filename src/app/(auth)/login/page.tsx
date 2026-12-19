import { AuthForms } from './AuthForms';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const notice = (await searchParams)?.notice;
  return (
    <main className="alerith-shell alerith-main flex min-h-dvh flex-1 items-center">
      <div className="w-full">
        <AuthForms expired={notice === 'link'} />
      </div>
    </main>
  );
}
