"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Check, 
  X, 
  Loader2, 
  IndianRupee,
  Sparkles,
  Shield,
  Zap,
  Users,
  ChevronRight,
} from "lucide-react";

// Plan types
type PlanType = "FREE" | "BASIC" | "PRO" | "FAMILY";
type BillingInterval = "MONTHLY" | "QUARTERLY" | "YEARLY";

interface PlanFeature {
  name: string;
  free: string | boolean;
  basic: string | boolean;
  pro: string | boolean;
  family: string | boolean;
}

interface PlanDetails {
  name: string;
  description: string;
  priceMonthly: number;
  priceQuarterly: number;
  priceYearly: number;
  icon: typeof Zap;
  popular?: boolean;
  comingSoon?: boolean;
}

// Plan details
const PLANS: Record<PlanType, PlanDetails> = {
  FREE: {
    name: "Free",
    description: "Perfect for getting started",
    priceMonthly: 0,
    priceQuarterly: 0,
    priceYearly: 0,
    icon: Zap,
  },
  BASIC: {
    name: "Basic",
    description: "Everything for personal tracking",
    priceMonthly: 99,
    priceQuarterly: 267,
    priceYearly: 950,
    icon: Shield,
    popular: true,
  },
  PRO: {
    name: "Pro",
    description: "Advanced features for power users",
    priceMonthly: 199,
    priceQuarterly: 537,
    priceYearly: 1910,
    icon: Sparkles,
  },
  FAMILY: {
    name: "Family",
    description: "Share with your family",
    priceMonthly: 299,
    priceQuarterly: 807,
    priceYearly: 2870,
    icon: Users,
    comingSoon: true,
  },
};

// Feature comparison
const FEATURES: PlanFeature[] = [
  { name: "Expense entries", free: "50/month", basic: "Unlimited", pro: "Unlimited", family: "Unlimited" },
  { name: "Recurring schedules", free: "3", basic: "10", pro: "Unlimited", family: "Unlimited" },
  { name: "AI assistant queries", free: "5/month", basic: "50/month", pro: "300/month", family: "500/month" },
  { name: "CSV export", free: false, basic: true, pro: true, family: true },
  { name: "PDF reports", free: false, basic: false, pro: true, family: true },
  { name: "Advanced analytics", free: false, basic: false, pro: true, family: true },
  { name: "Budget alerts", free: false, basic: true, pro: true, family: true },
  { name: "Family sharing", free: false, basic: false, pro: false, family: true },
  { name: "Priority support", free: false, basic: false, pro: true, family: true },
];

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayResponse) => void;
  prefill: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes: Record<string, string>;
  theme: {
    color: string;
  };
  modal: {
    ondismiss: () => void;
  };
}

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
}

export default function PricingPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [billingInterval, setBillingInterval] = useState<BillingInterval>("MONTHLY");
  const [isLoading, setIsLoading] = useState<PlanType | null>(null);
  const [currentPlan, setCurrentPlan] = useState<PlanType>("FREE");

  // Load Razorpay script
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  // Fetch current subscription
  useEffect(() => {
    if (session?.user) {
      fetch("/api/payments/subscription")
        .then((res) => res.json())
        .then((data) => {
          if (data.plan?.type) {
            setCurrentPlan(data.plan.type as PlanType);
          }
        })
        .catch(console.error);
    }
  }, [session]);

  const getPrice = (plan: keyof typeof PLANS) => {
    switch (billingInterval) {
      case "QUARTERLY":
        return PLANS[plan].priceQuarterly;
      case "YEARLY":
        return PLANS[plan].priceYearly;
      default:
        return PLANS[plan].priceMonthly;
    }
  };

  const getMonthlyEquivalent = (plan: keyof typeof PLANS) => {
    const price = getPrice(plan);
    switch (billingInterval) {
      case "QUARTERLY":
        return Math.round(price / 3);
      case "YEARLY":
        return Math.round(price / 12);
      default:
        return price;
    }
  };

  const getDiscount = () => {
    switch (billingInterval) {
      case "QUARTERLY":
        return 10;
      case "YEARLY":
        return 20;
      default:
        return 0;
    }
  };

  const handleSubscribe = async (planType: PlanType) => {
    if (!session) {
      router.push("/auth/signin?callbackUrl=/pricing");
      return;
    }

    if (planType === "FREE" || planType === currentPlan) return;
    if (PLANS[planType].comingSoon) return;

    setIsLoading(planType);

    try {
      // Create checkout
      const response = await fetch("/api/payments/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planType,
          billingInterval,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create checkout");
      }

      // Open Razorpay checkout
      const options: RazorpayOptions = {
        key: data.razorpayKey,
        amount: data.order.amount,
        currency: data.order.currency,
        name: "AI Money Tracker",
        description: `${data.plan.name} - ${billingInterval.toLowerCase()}`,
        order_id: data.order.id,
        handler: async (response) => {
          // Verify payment
          const verifyResponse = await fetch("/api/payments/subscription", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
              planId: data.plan.planId,
              billingInterval,
            }),
          });

          if (verifyResponse.ok) {
            router.push("/dashboard?upgraded=true");
          } else {
            alert("Payment verification failed. Please contact support.");
          }
        },
        prefill: {
          name: data.customer.name,
          email: data.customer.email,
          contact: data.customer.contact,
        },
        notes: {
          userId: session.user.id,
          planType,
          billingInterval,
        },
        theme: {
          color: "#7c3aed",
        },
        modal: {
          ondismiss: () => {
            setIsLoading(null);
          },
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (error) {
      console.error("Checkout error:", error);
      alert("Failed to start checkout. Please try again.");
    } finally {
      setIsLoading(null);
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);
  };

  return (
    <div className="container max-w-6xl py-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold">Simple, Transparent Pricing</h1>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          Start free and upgrade as you grow. All plans include core expense tracking features.
        </p>
      </div>

      {/* Billing Toggle */}
      <div className="flex flex-col items-center gap-4">
        <Tabs value={billingInterval} onValueChange={(v) => setBillingInterval(v as BillingInterval)}>
          <TabsList className="grid grid-cols-3 w-fit">
            <TabsTrigger value="MONTHLY">Monthly</TabsTrigger>
            <TabsTrigger value="QUARTERLY">
              Quarterly
              <Badge variant="secondary" className="ml-2 text-xs">-10%</Badge>
            </TabsTrigger>
            <TabsTrigger value="YEARLY">
              Yearly
              <Badge variant="secondary" className="ml-2 text-xs">-20%</Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {getDiscount() > 0 && (
          <p className="text-sm text-green-600">
            Save {getDiscount()}% with {billingInterval.toLowerCase()} billing
          </p>
        )}
      </div>

      {/* Pricing Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        {(Object.keys(PLANS) as PlanType[]).map((planKey) => {
          const plan = PLANS[planKey];
          const Icon = plan.icon;
          const price = getPrice(planKey);
          const monthlyEquiv = getMonthlyEquivalent(planKey);
          const isCurrent = currentPlan === planKey;
          const isUpgrade = ["FREE", "BASIC", "PRO", "FAMILY"].indexOf(planKey) > 
                           ["FREE", "BASIC", "PRO", "FAMILY"].indexOf(currentPlan);

          return (
            <Card 
              key={planKey} 
              className={`relative ${plan.popular ? "border-primary shadow-lg" : ""}`}
            >
              {plan.popular && (
                <Badge className="absolute -top-3 left-1/2 -translate-x-1/2">
                  Most Popular
                </Badge>
              )}
              {plan.comingSoon && (
                <Badge variant="secondary" className="absolute -top-3 left-1/2 -translate-x-1/2">
                  Coming Soon
                </Badge>
              )}
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className={`p-2 rounded-lg ${plan.popular ? "bg-primary/10" : "bg-muted"}`}>
                    <Icon className={`h-5 w-5 ${plan.popular ? "text-primary" : ""}`} />
                  </div>
                  <CardTitle>{plan.name}</CardTitle>
                </div>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-bold">
                      {price === 0 ? "Free" : formatPrice(monthlyEquiv)}
                    </span>
                    {price > 0 && (
                      <span className="text-muted-foreground">/month</span>
                    )}
                  </div>
                  {price > 0 && billingInterval !== "MONTHLY" && (
                    <p className="text-sm text-muted-foreground">
                      {formatPrice(price)} billed {billingInterval.toLowerCase()}
                    </p>
                  )}
                </div>

                <Button
                  className="w-full"
                  variant={plan.popular ? "default" : "outline"}
                  disabled={
                    isLoading !== null || 
                    isCurrent || 
                    planKey === "FREE" || 
                    plan.comingSoon ||
                    !isUpgrade
                  }
                  onClick={() => handleSubscribe(planKey)}
                >
                  {isLoading === planKey ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : isCurrent ? (
                    "Current Plan"
                  ) : planKey === "FREE" ? (
                    "Free Forever"
                  ) : plan.comingSoon ? (
                    "Coming Soon"
                  ) : !isUpgrade ? (
                    "Contact Support"
                  ) : (
                    <>
                      Upgrade <ChevronRight className="ml-1 h-4 w-4" />
                    </>
                  )}
                </Button>

                <ul className="space-y-2 text-sm">
                  {FEATURES.slice(0, 5).map((feature) => {
                    const value = feature[planKey.toLowerCase() as keyof PlanFeature];
                    const hasFeature = value !== false;
                    return (
                      <li key={feature.name} className="flex items-center gap-2">
                        {hasFeature ? (
                          <Check className="h-4 w-4 text-green-500" />
                        ) : (
                          <X className="h-4 w-4 text-muted-foreground" />
                        )}
                        <span className={hasFeature ? "" : "text-muted-foreground"}>
                          {typeof value === "string" ? value : feature.name}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Feature Comparison Table */}
      <Card>
        <CardHeader>
          <CardTitle>Feature Comparison</CardTitle>
          <CardDescription>See what&apos;s included in each plan</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4">Feature</th>
                  <th className="text-center py-3 px-4">Free</th>
                  <th className="text-center py-3 px-4">Basic</th>
                  <th className="text-center py-3 px-4">Pro</th>
                  <th className="text-center py-3 px-4">Family</th>
                </tr>
              </thead>
              <tbody>
                {FEATURES.map((feature) => (
                  <tr key={feature.name} className="border-b">
                    <td className="py-3 px-4 font-medium">{feature.name}</td>
                    <td className="text-center py-3 px-4">
                      {typeof feature.free === "boolean" ? (
                        feature.free ? (
                          <Check className="h-5 w-5 text-green-500 mx-auto" />
                        ) : (
                          <X className="h-5 w-5 text-muted-foreground mx-auto" />
                        )
                      ) : (
                        feature.free
                      )}
                    </td>
                    <td className="text-center py-3 px-4">
                      {typeof feature.basic === "boolean" ? (
                        feature.basic ? (
                          <Check className="h-5 w-5 text-green-500 mx-auto" />
                        ) : (
                          <X className="h-5 w-5 text-muted-foreground mx-auto" />
                        )
                      ) : (
                        feature.basic
                      )}
                    </td>
                    <td className="text-center py-3 px-4">
                      {typeof feature.pro === "boolean" ? (
                        feature.pro ? (
                          <Check className="h-5 w-5 text-green-500 mx-auto" />
                        ) : (
                          <X className="h-5 w-5 text-muted-foreground mx-auto" />
                        )
                      ) : (
                        feature.pro
                      )}
                    </td>
                    <td className="text-center py-3 px-4">
                      {typeof feature.family === "boolean" ? (
                        feature.family ? (
                          <Check className="h-5 w-5 text-green-500 mx-auto" />
                        ) : (
                          <X className="h-5 w-5 text-muted-foreground mx-auto" />
                        )
                      ) : (
                        feature.family
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* FAQ */}
      <Card>
        <CardHeader>
          <CardTitle>Frequently Asked Questions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-medium">Can I change plans later?</h4>
            <p className="text-sm text-muted-foreground">
              Yes, you can upgrade anytime. Downgrades take effect at the end of your billing period.
            </p>
          </div>
          <div>
            <h4 className="font-medium">What payment methods are accepted?</h4>
            <p className="text-sm text-muted-foreground">
              We accept UPI, Credit/Debit cards, Net Banking, and Wallets via Razorpay.
            </p>
          </div>
          <div>
            <h4 className="font-medium">Is there a refund policy?</h4>
            <p className="text-sm text-muted-foreground">
              Yes, we offer a 7-day money-back guarantee if you&apos;re not satisfied.
            </p>
          </div>
          <div>
            <h4 className="font-medium">Is my data secure?</h4>
            <p className="text-sm text-muted-foreground">
              Absolutely. We use industry-standard encryption and never share your financial data.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
