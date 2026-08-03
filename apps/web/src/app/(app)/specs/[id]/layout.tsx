import { SpecProgressBar } from './_components/SpecProgressBar';
import { SharePanel } from './_components/SharePanel';

export default async function SpecLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <>
      {/* Share sits on the progress bar's header row, right-aligned (left of Hide) */}
      <div className="relative">
        <SpecProgressBar specId={id} />
        <div className="absolute top-4 right-20 z-30">
          <SharePanel specId={id} />
        </div>
      </div>
      {children}
    </>
  );
}
