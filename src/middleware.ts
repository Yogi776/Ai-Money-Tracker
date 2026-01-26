import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: {
    signIn: "/auth/signin",
  },
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/expenses/:path*",
    "/schedules/:path*",
    "/budgets/:path*",
    "/assistant/:path*",
    "/audit/:path*",
    "/templates/:path*",
    "/settings/:path*",
  ],
};
