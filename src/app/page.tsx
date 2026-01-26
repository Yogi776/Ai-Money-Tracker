import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  IndianRupee,
  TrendingUp,
  Calendar,
  Bot,
  Shield,
  Smartphone,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted">
      {/* Navigation */}
      <nav className="container mx-auto px-4 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <IndianRupee className="h-8 w-8 text-primary" />
          <span className="text-xl font-bold">AI Money Tracker</span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/auth/signin">
            <Button variant="ghost">Sign In</Button>
          </Link>
          <Link href="/auth/signin">
            <Button>Get Started</Button>
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <h1 className="text-4xl md:text-6xl font-bold mb-6">
          Smart Money Management
          <br />
          <span className="text-primary">Made for India</span>
        </h1>
        <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
          Track your daily expenses, manage EMI, LIC, SIP, and recurring bills
          with AI-powered insights. Get smart suggestions in Indian context.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/auth/signin">
            <Button size="lg" className="w-full sm:w-auto">
              Start Free Trial
            </Button>
          </Link>
          <Link href="#features">
            <Button size="lg" variant="outline" className="w-full sm:w-auto">
              Learn More
            </Button>
          </Link>
        </div>
        
        {/* Stats */}
        <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <div className="text-3xl font-bold text-primary">₹100Cr+</div>
            <div className="text-muted-foreground">Expenses Tracked</div>
          </div>
          <div>
            <div className="text-3xl font-bold text-primary">50K+</div>
            <div className="text-muted-foreground">Active Users</div>
          </div>
          <div>
            <div className="text-3xl font-bold text-primary">30+</div>
            <div className="text-muted-foreground">Indian Categories</div>
          </div>
          <div>
            <div className="text-3xl font-bold text-primary">99.9%</div>
            <div className="text-muted-foreground">Uptime</div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="container mx-auto px-4 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">
          Everything You Need to Manage Money
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {/* Feature 1 */}
          <div className="p-6 rounded-lg border bg-card">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <IndianRupee className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Indian-First Design</h3>
            <p className="text-muted-foreground">
              Built for India with ₹ formatting, Indian categories (EMI, LIC,
              SIP), UPI support, and fiscal year (Apr-Mar) views.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="p-6 rounded-lg border bg-card">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Calendar className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Recurring Bills</h3>
            <p className="text-muted-foreground">
              Auto-track EMI, rent, subscriptions, mobile recharge. Set it once,
              forget it. Smart deduplication prevents double entries.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="p-6 rounded-lg border bg-card">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Bot className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">AI Assistant</h3>
            <p className="text-muted-foreground">
              Ask questions like &ldquo;How much on food last quarter?&rdquo; Get
              predictions, anomaly detection, and budget suggestions.
            </p>
          </div>

          {/* Feature 4 */}
          <div className="p-6 rounded-lg border bg-card">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <TrendingUp className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Smart Dashboards</h3>
            <p className="text-muted-foreground">
              Monthly, quarterly, yearly views. Category trends, payment mode
              splits, merchant analysis. Export to CSV.
            </p>
          </div>

          {/* Feature 5 */}
          <div className="p-6 rounded-lg border bg-card">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Shield className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Budget Alerts</h3>
            <p className="text-muted-foreground">
              Set monthly and category budgets. Get notified at 80% and 100%.
              Never overspend again.
            </p>
          </div>

          {/* Feature 6 */}
          <div className="p-6 rounded-lg border bg-card">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Smartphone className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">UPI & All Modes</h3>
            <p className="text-muted-foreground">
              Track UPI, cash, cards, net banking, wallets. See which payment
              modes you use most.
            </p>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="container mx-auto px-4 py-20 bg-muted/50 rounded-3xl">
        <h2 className="text-3xl font-bold text-center mb-4">
          30+ Indian Expense Categories
        </h2>
        <p className="text-center text-muted-foreground mb-8 max-w-2xl mx-auto">
          Pre-configured categories for Indian spending patterns. From daily
          chai to yearly LIC premiums.
        </p>
        <div className="flex flex-wrap justify-center gap-2 max-w-4xl mx-auto">
          {[
            "Groceries",
            "Vegetables",
            "Milk",
            "Fuel",
            "Metro/Auto",
            "Electricity",
            "Water",
            "Gas Cylinder",
            "Mobile Recharge",
            "Internet",
            "OTT",
            "Dining Out",
            "Swiggy/Zomato",
            "Medical",
            "Pharmacy",
            "Tuition",
            "School Fees",
            "Rent",
            "EMI",
            "LIC Premium",
            "SIP",
            "FD/RD",
            "Donation",
            "Festival",
            "Travel",
            "Clothing",
            "Society Charges",
            "Insurance",
          ].map((cat) => (
            <span
              key={cat}
              className="px-3 py-1 bg-background rounded-full text-sm border"
            >
              {cat}
            </span>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <h2 className="text-3xl font-bold mb-4">
          Ready to Take Control of Your Finances?
        </h2>
        <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
          Join thousands of Indians who track their money smarter. Start free,
          no credit card required.
        </p>
        <Link href="/auth/signin">
          <Button size="lg">Get Started for Free</Button>
        </Link>
      </section>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-primary" />
            <span className="font-semibold">AI Money Tracker</span>
          </div>
          <p className="text-sm text-muted-foreground">
            © 2024 AI Money Tracker. Made with ❤️ in India.
          </p>
          <div className="flex gap-4 text-sm text-muted-foreground">
            <Link href="#" className="hover:text-foreground">
              Privacy
            </Link>
            <Link href="#" className="hover:text-foreground">
              Terms
            </Link>
            <Link href="#" className="hover:text-foreground">
              Contact
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
