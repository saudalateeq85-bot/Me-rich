import { Button } from "@/components/Button";
import { Container } from "@/components/Sections";

export default function NotFound() {
  return (
    <section className="relative flex min-h-[80dvh] items-center overflow-hidden pt-28 pb-16">
      <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="glow pointer-events-none absolute left-1/2 top-1/3 h-[480px] w-[720px] -translate-x-1/2" aria-hidden="true" />
      <Container className="relative text-center">
        <p className="display text-gradient text-[clamp(120px,24vw,280px)]">404</p>
        <h1 className="mt-2 text-[clamp(30px,4vw,48px)] heading">This page hasn’t been built yet.</h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-muted">
          The link may be broken, or the page may have moved. Let’s get you somewhere useful.
        </p>
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <Button href="/">Back to home</Button>
          <Button href="/contact" variant="secondary">
            Start a project
          </Button>
        </div>
      </Container>
    </section>
  );
}
