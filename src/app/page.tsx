"use client";

import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, doc, getDoc } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import {
  calculateStickerPrice,
  calculateMOSPrice,
  estimateFuturePE
} from "@/lib/rule-one";
import { cn } from "@/lib/utils";
import { getPortfolio } from "./portfolio/actions";
import { PriceAlert } from "@/lib/types";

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
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const isMockAuth = process.env.NEXT_PUBLIC_MOCK_AUTH === 'true';
      let targetMOS = 50;
      let watchlistDocs: any[] = [];
      let portfolioValue = 0;

      if (isMockAuth) {
        // Provide mock data for dashboard stats in sandbox environment
        targetMOS = 50;
        watchlistDocs = [
          { data: () => ({ ticker: 'AAPL', currentPrice: 150, eps: 6.5, growthRate: 0.12, historicalHighPE: 30 }) },
          { data: () => ({ ticker: 'MSFT', currentPrice: 300, eps: 10, growthRate: 0.15, historicalHighPE: 35 }) },
          { data: () => ({ ticker: 'GOOGL', currentPrice: 140, eps: 5.8, growthRate: 0.14, historicalHighPE: 28 }) },
          { data: () => ({ ticker: 'WNDR', currentPrice: 50, eps: 5, growthRate: 0.20, historicalHighPE: 40 }) }
        ];
        portfolioValue = 12500.75;
      } else {
        // Fetch real data from Firestore
        const settingsRef = doc(db, "users", user.uid, "settings", "profile");
        const settingsSnap = await getDoc(settingsRef);
        targetMOS = settingsSnap.exists() ? settingsSnap.data().targetMOS : 50;

        const q = query(collection(db, "users", user.uid, "watchlist"));
        const querySnapshot = await getDocs(q);
        watchlistDocs = querySnapshot.docs;

        const portfolioData = await getPortfolio();
        portfolioValue = portfolioData.totalValue;
      }

      const watchlistCount = watchlistDocs.length;
      let wonderfulCount = 0;
      const priceAlerts: PriceAlert[] = [];

      watchlistDocs.forEach(doc => {
        const data = doc.data();
        const futurePE = estimateFuturePE(data.growthRate, data.historicalHighPE);
        const stickerPrice = calculateStickerPrice(data.eps, data.growthRate, futurePE);
        const mosPrice = calculateMOSPrice(stickerPrice, targetMOS);

        if (data.currentPrice <= mosPrice) {
          wonderfulCount++;
          priceAlerts.push({
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            mosPrice: mosPrice,
            type: 'BUY_NOW'
          });
        } else if (data.currentPrice <= mosPrice * 1.1) {
          priceAlerts.push({
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            mosPrice: mosPrice,
            type: 'NEAR_MOS'
          });
        }
      });

      // Sort alerts: BUY_NOW first
      priceAlerts.sort((a, b) => {
        if (a.type === 'BUY_NOW' && b.type !== 'BUY_NOW') return -1;
        if (a.type !== 'BUY_NOW' && b.type === 'BUY_NOW') return 1;
        return 0;
      });

      setStats({
        wonderful: wonderfulCount,
        watchlist: watchlistCount,
        portfolioValue: portfolioValue
      });
      setAlerts(priceAlerts);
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
          <h3 className="text-sm font-bold mb-4 uppercase tracking-wider text-muted-foreground">Price Alerts</h3>
          <div className="space-y-4">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading alerts...</p>
            ) : alerts.length > 0 ? (
              alerts.map((alert) => (
                <div key={alert.ticker} className="flex items-center gap-4 p-3 rounded-xl bg-slate-900/50 border border-border/50">
                  <div className={cn(
                    "w-2 h-2 rounded-full",
                    alert.type === 'BUY_NOW' ? "bg-green-500" : "bg-yellow-500"
                  )}></div>
                  <div className="flex-1">
                    <p className="text-sm font-bold">{alert.ticker}</p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                      {alert.type === 'BUY_NOW' ? "Strong Buy Opportunity" : "Approaching MOS"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">${alert.currentPrice.toFixed(2)}</p>
                    <p className="text-[10px] text-muted-foreground">MOS: ${alert.mosPrice.toFixed(2)}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground italic">No active price alerts. Market is currently disciplined.</p>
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
