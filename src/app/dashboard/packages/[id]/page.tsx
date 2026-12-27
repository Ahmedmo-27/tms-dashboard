import Content from "./package-detail";

// One prerendered page serves every id: middleware.ts rewrites to it and the
// content reads the real id from the address.
export function generateStaticParams() {
  return [{ id: "shell" }];
}

export default function Page() {
  return <Content />;
}
