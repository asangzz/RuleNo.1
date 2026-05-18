"use client";

import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, doc, getDoc } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import {
  calculateStickerPrice,
  calculateMOSPrice,
  estimateFuturePE,
  isPriceAtMOS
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
    if (!user && process.env.NEXT_PUBLIC_MOCK_AUTH !== 'true') {
      setLoading(false);
      return;
    }
    try {
      interface WatchlistDoc {
        id?: string;
        ticker: string;
        eps: number;
        growthRate: number;
        historicalHighPE: number;
        currentPrice: number;
      }
      let watchlistDocs: WatchlistDoc[] = [];
      let targetMOS = 50;

      if (user) {
        // Fetch user settings
        const settingsRef = doc(db, "users", user.uid, "settings", "profile");
        const settingsSnap = await getDoc(settingsRef);
        targetMOS = settingsSnap.exists() ? settingsSnap.data().targetMOS : 50;

        const q = query(collection(db, "users", user.uid, "watchlist"));
        const querySnapshot = await getDocs(q);
        watchlistDocs = querySnapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ticker: data.ticker,
            eps: data.eps,
            growthRate: data.growthRate,
            historicalHighPE: data.historicalHighPE,
            currentPrice: data.currentPrice
          };
        });
      } else if (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true') {
        // Provide mock data if no user but mock auth is enabled
        watchlistDocs = [
          { ticker: "AAPL", eps: 6.57, growthRate: 0.12, historicalHighPE: 30, currentPrice: 60 },
          { ticker: "MSFT", eps: 11.03, growthRate: 0.15, historicalHighPE: 35, currentPrice: 250 }
        ];
      }

      const watchlistCount = watchlistDocs.length;
      let wonderfulCount = 0;
      const newAlerts: PriceAlert[] = [];

      watchlistDocs.forEach(data => {
        const futurePE = estimateFuturePE(data.growthRate, data.historicalHighPE);
        const stickerPrice = calculateStickerPrice(data.eps, data.growthRate, futurePE);
        const mosPrice = calculateMOSPrice(stickerPrice, targetMOS);

        if (isPriceAtMOS(data.currentPrice, mosPrice)) {
          wonderfulCount++;
          newAlerts.push({
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            mosPrice: mosPrice,
            status: 'BUY_NOW'
          });
        } else if (data.currentPrice <= mosPrice * 1.1) {
          newAlerts.push({
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            mosPrice: mosPrice,
            status: 'NEAR_MOS'
          });
        }
      });

      // Sort alerts: BUY_NOW first, then by biggest discount
      newAlerts.sort((a, b) => {
        if (a.status === 'BUY_NOW' && b.status === 'NEAR_MOS') return -1;
        if (a.status === 'NEAR_MOS' && b.status === 'BUY_NOW') return 1;

        const discountA = (a.mosPrice - a.currentPrice) / a.mosPrice;
        const discountB = (b.mosPrice - b.currentPrice) / b.mosPrice;
        return discountB - discountA;
      });

      setAlerts(newAlerts);

      // Fetch portfolio value
      const portfolioData = await getPortfolio();

      setStats({
        wonderful: wonderfulCount,
        watchlist: watchlistCount,
        portfolioValue: portfolioData?.totalValue || 0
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

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <div className="lg:col-span-2 p-6 bg-card border border-border rounded-2xl">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Price Alerts</h3>
            <span className="text-[10px] font-black bg-accent/10 text-accent px-2 py-0.5 rounded-full">ACTIVE SCAN</span>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="animate-pulse space-y-3">
                {[1, 2].map(i => <div key={i} className="h-16 bg-slate-800/50 rounded-xl" />)}
              </div>
            ) : alerts.length > 0 ? (
              alerts.slice(0, 4).map((alert) => (
                <div key={alert.ticker} className="flex items-center justify-between p-4 bg-slate-900/50 border border-border/50 rounded-xl hover:border-accent/30 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-10 h-10 rounded-lg flex items-center justify-center font-black text-xs",
                      alert.status === 'BUY_NOW' ? "bg-green-500/20 text-green-500" : "bg-yellow-500/20 text-yellow-500"
                    )}>
                      {alert.ticker}
                    </div>
                    <div>
                      <p className="text-sm font-bold">{alert.status === 'BUY_NOW' ? "Strong Buy Signal" : "Approaching MOS"}</p>
                      <p className="text-xs text-muted-foreground">Price: ${alert.currentPrice.toFixed(2)} • MOS: ${alert.mosPrice.toFixed(2)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={cn(
                      "text-[10px] font-black px-2 py-1 rounded-md uppercase tracking-tighter",
                      alert.status === 'BUY_NOW' ? "bg-green-500 text-green-950" : "bg-yellow-500 text-yellow-950"
                    )}>
                      {alert.status === 'BUY_NOW' ? "BUY NOW" : "WATCH"}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <p className="text-sm text-muted-foreground italic">No immediate buy signals detected in your watchlist.</p>
              </div>
            )}
          </div>
        </div>

        <div className="p-6 bg-gradient-to-br from-accent/10 to-transparent border border-accent/20 rounded-2xl flex flex-col justify-between">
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
