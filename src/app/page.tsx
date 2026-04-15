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

interface PriceAlert {
  ticker: string;
  type: 'BUY_NOW' | 'NEAR_MOS';
  currentPrice: number;
  mosPrice: number;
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
      let watchlistDocs: { data: () => any }[] = [];
      let targetMOS = 50;

      if (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true') {
        // Mock data for development/verification
        watchlistDocs = [
          { data: () => ({ ticker: 'AAPL', currentPrice: 50, eps: 6.5, growthRate: 0.12, historicalHighPE: 30 }) },
          { data: () => ({ ticker: 'MSFT', currentPrice: 160, eps: 10, growthRate: 0.15, historicalHighPE: 35 }) },
          { data: () => ({ ticker: 'TSLA', currentPrice: 160, eps: 4, growthRate: 0.20, historicalHighPE: 50 }) }
        ];
      } else if (user) {
        // Fetch user settings
        const settingsRef = doc(db, "users", user.uid, "settings", "profile");
        const settingsSnap = await getDoc(settingsRef);
        targetMOS = settingsSnap.exists() ? settingsSnap.data().targetMOS : 50;

        const q = query(collection(db, "users", user.uid, "watchlist"));
        const querySnapshot = await getDocs(q);
        watchlistDocs = querySnapshot.docs;
      }

      const watchlistCount = watchlistDocs.length;
      const priceAlerts: PriceAlert[] = [];
      let wonderfulCount = 0;

      watchlistDocs.forEach(d => {
        const data = d.data();
        const futurePE = estimateFuturePE(data.growthRate, data.historicalHighPE);
        const stickerPrice = calculateStickerPrice(data.eps, data.growthRate, futurePE);
        const mosPrice = calculateMOSPrice(stickerPrice, targetMOS);

        if (data.currentPrice <= mosPrice) {
          wonderfulCount++;
          priceAlerts.push({
            ticker: data.ticker,
            type: 'BUY_NOW',
            currentPrice: data.currentPrice,
            mosPrice: mosPrice
          });
        } else if (data.currentPrice <= mosPrice * 1.1) {
          priceAlerts.push({
            ticker: data.ticker,
            type: 'NEAR_MOS',
            currentPrice: data.currentPrice,
            mosPrice: mosPrice
          });
        }
      });

      // Fetch portfolio value
      let portfolioData;
      try {
        portfolioData = await getPortfolio();
      } catch (e) {
        console.error("Failed to fetch portfolio:", e);
        portfolioData = { totalValue: 0 };
      }

      setStats({
        wonderful: wonderfulCount,
        watchlist: watchlistCount,
        portfolioValue: portfolioData.totalValue
      });

      setAlerts(priceAlerts.sort((a, b) => (a.type === b.type ? 0 : a.type === 'BUY_NOW' ? -1 : 1)));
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

      {alerts.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Price Alerts</h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {alerts.map((alert) => (
              <div key={alert.ticker} className={cn(
                "p-4 border rounded-xl flex flex-col gap-1 transition-all hover:scale-[1.02]",
                alert.type === 'BUY_NOW' ? "bg-green-500/10 border-green-500/20" : "bg-accent/10 border-accent/20"
              )}>
                <div className="flex justify-between items-center">
                  <span className="font-black text-lg">{alert.ticker}</span>
                  <span className={cn(
                    "text-[10px] px-2 py-0.5 rounded-full font-bold",
                    alert.type === 'BUY_NOW' ? "bg-green-500 text-green-950" : "bg-accent text-accent-foreground"
                  )}>
                    {alert.type === 'BUY_NOW' ? 'BUY NOW' : 'NEAR MOS'}
                  </span>
                </div>
                <div className="flex justify-between items-baseline mt-2">
                  <span className="text-xs text-muted-foreground">Price</span>
                  <span className="font-bold">${alert.currentPrice.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">MOS</span>
                  <span className="text-xs font-medium">${alert.mosPrice.toFixed(2)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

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
          <h3 className="text-sm font-bold mb-4 uppercase tracking-wider text-muted-foreground">Recent Activity</h3>
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-2 h-2 rounded-full bg-accent"></div>
              <p className="text-sm">Added <span className="font-bold">AAPL</span> to Watchlist</p>
              <span className="ml-auto text-xs text-muted-foreground">2d ago</span>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-2 h-2 rounded-full bg-green-500"></div>
              <p className="text-sm"><span className="font-bold">MSFT</span> hit MOS Price</p>
              <span className="ml-auto text-xs text-muted-foreground">5d ago</span>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-2 h-2 rounded-full bg-slate-700"></div>
              <p className="text-sm">Started analysis for <span className="font-bold">TSLA</span></p>
              <span className="ml-auto text-xs text-muted-foreground">1w ago</span>
            </div>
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
