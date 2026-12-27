This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Cloudflare

The dashboard runs on Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare).

1. Create `.env.production.local` with `NEXT_PUBLIC_TMS_API_URL` set to the production API. Use that exact file name: it overrides the localhost URL in `.env.local` for production builds only. Next.js bakes the value in at build time, so changing it needs a new deploy.
2. Sign in once with `npx wrangler login`.
3. `npm run preview` runs the build locally in the Workers runtime.
4. `npm run deploy` builds and publishes. Pushing to GitHub does not deploy.
