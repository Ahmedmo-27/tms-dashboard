import Content from "./client-detail";

// One prerendered page serves every id: middleware.ts rewrites to it and the
// content reads the real id from the address.
export function generateStaticParams() {
  return [{ memberId: "shell" }];
}

export default function Page() {
  return <Content />;
}
