import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SuspenseFallback } from "@/components/layout/SuspenseFallback";
import { getCurrentUser } from "@/lib/auth";
import styles from "./page.module.css";

import { canAccessProtectedRoutes } from "@/lib/authorization";

async function HomePageContent() {
  const user = await getCurrentUser();

  // Redirect authenticated users to their dashboard.
  if (user) {
    if (canAccessProtectedRoutes(user)) {
      redirect("/dashboard");
    }

    redirect("/login");
  }

  // No authenticated user: render the public landing page.
  return (
    <main className={styles.landingPage}>
      <section className={styles.hero}>
        <div className={styles.heroContent}>
          <span className={styles.eyebrow}>IT Support Management</span>

          <h1>
            IT Support Made
            <span> Simple.</span>
          </h1>

          <p>
            Submit support requests, track their progress, and stay connected
            with your IT support team through one simple platform.
          </p>

          <div className={styles.heroActions}>
            <Link href="/sign-up" className={styles.primaryButton}>
              Get Started
            </Link>

            <Link href="/login" className={styles.secondaryButton}>
              Sign In
            </Link>
          </div>
        </div>
      </section>

      <section className={styles.features}>
        <article className={styles.featureCard}>
          <h2>Submit Tickets</h2>
          <p>
            Easily create support requests whenever you encounter a technical
            problem.
          </p>
        </article>

        <article className={styles.featureCard}>
          <h2>Track Progress</h2>
          <p>
            Follow your requests and stay informed about their current status.
          </p>
        </article>

        <article className={styles.featureCard}>
          <h2>Get Support</h2>
          <p>
            Stay connected with your support team until your issues are
            resolved.
          </p>
        </article>
      </section>

      <footer className={styles.footer}>
        <p>© 2026 SupportDesk. All rights reserved.</p>
      </footer>
    </main>
  );
}

export default async function HomePage() {
  return (
    <Suspense fallback={<SuspenseFallback variant="guest" />}>
      <HomePageContent />
    </Suspense>
  );
}
