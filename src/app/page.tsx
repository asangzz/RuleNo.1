"use client";

import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, doc, getDoc } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import {
  calculateRuleOneMetrics
} from "@/lib/rule-one";
import { cn } from "@/lib/utils";
import { getPortfolio } from "./portfolio/actions";

interface PriceAlert {
  ticker: string;
  currentPrice: number;
  mosPrice: number;
  status: 'BUY_NOW' | 'NEAR_MOS';
  discountToMOS: number;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    wonderful: 0,
    watchlist: 0,
    portfolioValue: 0
  });
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    if (!user && process.env.NEXT_PUBLIC_MOCK_AUTH !== 'true') {
      setLoading(false);
      return;
    }
    try {
      let targetMOS = 50;
      let watchlistDocs: {
        ticker: string;
        currentPrice: number;
        eps: number;
        growthRate: number;
        historicalHighPE: number;
      }[] = [];

      if (user) {
        // Fetch user settings
        const settingsRef = doc(db, "users", user.uid, "settings", "profile");
        const settingsSnap = await getDoc(settingsRef);
        targetMOS = settingsSnap.exists() ? settingsSnap.data().targetMOS : 50;

        const q = query(collection(db, "users", user.uid, "watchlist"));
        const querySnapshot = await getDocs(q);
        watchlistDocs = querySnapshot.docs.map(d => {
          const data = d.data();
          return {
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            eps: data.eps,
            growthRate: data.growthRate,
            historicalHighPE: data.historicalHighPE
          };
        });
      } else if (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true') {
        // Mock watchlist data for development
        targetMOS = 50;
        watchlistDocs = [
          { ticker: 'AAPL', currentPrice: 80, eps: 6.5, growthRate: 0.15, historicalHighPE: 30 },
          { ticker: 'MSFT', currentPrice: 400, eps: 11.5, growthRate: 0.12, historicalHighPE: 35 },
          { ticker: 'GOOGL', currentPrice: 100, eps: 5.8, growthRate: 0.18, historicalHighPE: 25 },
          { ticker: 'META', currentPrice: 450, eps: 14.8, growthRate: 0.20, historicalHighPE: 30 }
        ];
      }

      const watchlistCount = watchlistDocs.length;
      let wonderfulCount = 0;
      const priceAlerts: PriceAlert[] = [];

      watchlistDocs.forEach(data => {
        const metrics = calculateRuleOneMetrics({
          ticker: data.ticker,
          currentPrice: data.currentPrice,
          eps: data.eps,
          growthRate: data.growthRate,
          historicalHighPE: data.historicalHighPE
        }, targetMOS);

        if (metrics.isWonderful) {
          wonderfulCount++;
          priceAlerts.push({
            ticker: metrics.ticker,
            currentPrice: metrics.currentPrice,
            mosPrice: metrics.mosPrice,
            status: 'BUY_NOW',
            discountToMOS: ((metrics.mosPrice - metrics.currentPrice) / metrics.mosPrice) * 100
          });
        } else if (metrics.currentPrice <= metrics.mosPrice * 1.1) {
          // Within 10% of MOS
          priceAlerts.push({
            ticker: metrics.ticker,
            currentPrice: metrics.currentPrice,
            mosPrice: metrics.mosPrice,
            status: 'NEAR_MOS',
            discountToMOS: ((metrics.mosPrice - metrics.currentPrice) / metrics.mosPrice) * 100
          });
        }
      });

      // Sort alerts: BUY_NOW first, then by highest discount
      priceAlerts.sort((a, b) => {
        if (a.status === b.status) {
          return b.discountToMOS - a.discountToMOS;
        }
        return a.status === 'BUY_NOW' ? -1 : 1;
      });

      setAlerts(priceAlerts.slice(0, 4));

      // Fetch portfolio value
      const portfolioData = await getPortfolio();

      setStats({
        wonderful: wonderfulCount,
        watchlist: watchlistCount,
        portfolioValue: portfolioData.totalValue
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Mock data for the heatmap (last 12 months of market consistency)
  const heatmapData = Array.from({ length: 52 }, () => Math.random());

  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Command Center</h2>
        <p className="text-muted-foreground">Welcome back. Your investment journey is on track.</p>
      </header>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <div className="p-6 bg-card border border-border rounded-2xl shadow-sm">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Wonderful Businesses</h3>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-4xl font-bold">{loading ? "..." : stats.wonderful}</p>
            <span className="text-green-500 text-sm font-medium">ON SALE</span>
          </div>
        </div>
        <div className="p-6 bg-card border border-border rounded-2xl shadow-sm">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Total Watchlist</h3>
          <p className="text-4xl font-bold mt-2">{loading ? "..." : stats.watchlist}</p>
        </div>
        <div className="p-6 bg-card border border-border rounded-2xl shadow-sm">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Portfolio Value</h3>
          <p className="text-4xl font-bold mt-2">
            {loading ? "..." : `$${stats.portfolioValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </p>
        </div>
      </div>

      <div className="p-8 bg-card border border-border rounded-2xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-lg font-bold">Market Consistency</h3>
            <p className="text-sm text-muted-foreground">Tracking Rule No. 1 indicators over the last 52 weeks.</p>
          </div>
          <div className="flex gap-1">
            <div className="w-3 h-3 bg-slate-800 rounded-sm"></div>
            <div className="w-3 h-3 bg-accent/30 rounded-sm"></div>
            <div className="w-3 h-3 bg-accent/60 rounded-sm"></div>
            <div className="w-3 h-3 bg-accent rounded-sm"></div>
          </div>
        </div>

        <div className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-2 overflow-x-auto pb-4">
          {heatmapData.map((val, i) => (
            <div
              key={i}
              className={cn(
                "h-12 w-full rounded-md transition-all hover:scale-105 cursor-help",
                val < 0.25 ? "bg-slate-900" :
                val < 0.5 ? "bg-accent/20" :
                val < 0.75 ? "bg-accent/50" : "bg-accent"
              )}
              title={`Week ${i + 1}: ${(val * 100).toFixed(0)}% consistency`}
            />
          ))}
        </div>
        <div className="flex justify-between mt-2 text-[10px] text-muted-foreground uppercase font-bold tracking-tighter">
          <span>1 Year Ago</span>
          <span>Today</span>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="p-6 bg-card border border-border rounded-2xl">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Price Alerts</h3>
            <span className="text-[10px] bg-accent/10 text-accent px-2 py-0.5 rounded-full font-bold">WATCHLIST</span>
          </div>
          <div className="space-y-4">
            {alerts.length > 0 ? (
              alerts.map((alert) => (
                <div key={alert.ticker} className="flex items-center justify-between p-3 bg-background/50 border border-border/50 rounded-xl hover:border-accent/30 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-card border border-border rounded-lg flex items-center justify-center font-bold text-xs">
                      {alert.ticker}
                    </div>
                    <div>
                      <p className="text-sm font-bold">{alert.ticker}</p>
                      <p className="text-[10px] text-muted-foreground uppercase">Price: ${alert.currentPrice.toFixed(2)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={cn(
                      "text-[10px] font-black uppercase px-2 py-0.5 rounded-full inline-block mb-1",
                      alert.status === 'BUY_NOW' ? "bg-green-500 text-green-950" : "bg-yellow-500/10 text-yellow-500"
                    )}>
                      {alert.status === 'BUY_NOW' ? 'Buy Now' : 'Near MOS'}
                    </div>
                    <p className="text-xs font-bold text-muted-foreground">MOS: ${alert.mosPrice.toFixed(2)}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground italic">No immediate buy opportunities found.</p>
              </div>
            )}
          </div>
        </div>

        <div className="p-6 bg-gradient-to-br from-accent/10 to-transparent border border-accent/20 rounded-2xl">
          <h3 className="text-sm font-bold mb-4 uppercase tracking-wider text-accent">Rule No. 1 Tip</h3>
          <p className="text-sm leading-relaxed">
            &ldquo;The first rule of investment is: Don&apos;t lose money. And the second rule of investment is: Don&apos;t forget the first rule. Everything else should be based on this.&rdquo;
          </p>
          <button className="mt-4 text-xs font-bold text-accent hover:underline">LEARN MORE →</button>
        </div>
      </div>
    </div>
  );
}
