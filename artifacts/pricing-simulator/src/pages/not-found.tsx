import { Link } from 'wouter';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24">
      <p className="eyebrow">404</p>
      <h1 className="display text-4xl mt-2">This line item doesn't exist.</h1>
      <Link href="/" data-testid="link-404-home" className="inline-block mt-6 text-sm text-accent underline underline-offset-4">Return to the simulator</Link>
    </div>
  );
}
