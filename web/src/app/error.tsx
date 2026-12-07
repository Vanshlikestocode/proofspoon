"use client";
export default function Failed({ reset }: { reset: () => void }) { return <div className="wrap py-24" role="alert"><h1 className="text-5xl">That label wasn&rsquo;t checked</h1><p className="mt-4">Something went wrong on our side. Don&rsquo;t take this as a result.</p><button type="button" className="btn btn-main mt-6" onClick={reset}>Start again</button></div>; }
