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

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    wonderful: 0,
    watchlist: 0,
    portfolioValue: 0
  });
  const [alerts, setAlerts] = useState<{
    ticker: string;
    type: 'BUY_NOW' | 'NEAR_MOS';
    currentPrice: number;
    mosPrice: number;
    discountToMOS: number;
  }[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      // Fetch user settings
      const settingsRef = doc(db, "users", user.uid, "settings", "profile");
      const settingsSnap = await getDoc(settingsRef);
      const targetMOS = settingsSnap.exists() ? settingsSnap.data().targetMOS : 50;

      let querySnapshot;
      let watchlistData: any[] = [];

      if (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true') {
        watchlistData = [
          { ticker: 'AAPL', currentPrice: 150, eps: 6.3, growthRate: 15, historicalHighPE: 30 },
          { ticker: 'MSFT', currentPrice: 400, eps: 11.5, growthRate: 12, historicalHighPE: 35 },
          { ticker: 'GOOGL', currentPrice: 140, eps: 5.8, growthRate: 18, historicalHighPE: 25 },
        ];
      } else {
        const q = query(collection(db, "users", user.uid, "watchlist"));
        querySnapshot = await getDocs(q);
        watchlistData = querySnapshot.docs.map(doc => doc.data());
      }

      const watchlistCount = watchlistData.length;

      let wonderfulCount = 0;
      const priceAlerts: typeof alerts = [];

      watchlistData.forEach(data => {
        const futurePE = estimateFuturePE(data.growthRate, data.historicalHighPE);
        const stickerPrice = calculateStickerPrice(data.eps, data.growthRate, futurePE);
        const mosPrice = calculateMOSPrice(stickerPrice, targetMOS);

        const isBuyNow = data.currentPrice <= mosPrice;
        const isNearMOS = !isBuyNow && data.currentPrice <= mosPrice * 1.1;

        if (isBuyNow) {
          wonderfulCount++;
          priceAlerts.push({
            ticker: data.ticker,
            type: 'BUY_NOW',
            currentPrice: data.currentPrice,
            mosPrice: mosPrice,
            discountToMOS: ((mosPrice - data.currentPrice) / mosPrice) * 100
          });
        } else if (isNearMOS) {
          priceAlerts.push({
            ticker: data.ticker,
            type: 'NEAR_MOS',
            currentPrice: data.currentPrice,
            mosPrice: mosPrice,
            discountToMOS: ((mosPrice - data.currentPrice) / mosPrice) * 100
          });
        }
      });

      // Sort alerts: BUY_NOW first, then by highest discount
      priceAlerts.sort((a, b) => {
        if (a.type === 'BUY_NOW' && b.type !== 'BUY_NOW') return -1;
        if (a.type !== 'BUY_NOW' && b.type === 'BUY_NOW') return 1;
        return b.discountToMOS - a.discountToMOS;
      });

      // Fetch portfolio value
      const portfolioData = await getPortfolio();

      setStats({
        wonderful: wonderfulCount,
        watchlist: watchlistCount,
        portfolioValue: portfolioData.totalValue
      });
      setAlerts(priceAlerts);
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
              alerts.slice(0, 5).map((alert) => (
                <div key={alert.ticker} className="flex items-center justify-between group cursor-default">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      alert.type === 'BUY_NOW' ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" : "bg-yellow-500"
                    )}></div>
                    <div>
                      <p className="text-sm font-bold">{alert.ticker}</p>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">
                        {alert.type === 'BUY_NOW' ? 'Strong Buy' : 'Approaching MOS'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">${alert.currentPrice.toFixed(2)}</p>
                    <p className={cn(
                      "text-[10px] font-bold uppercase",
                      alert.discountToMOS >= 0 ? "text-green-500" : "text-yellow-500"
                    )}>
                      {alert.discountToMOS >= 0
                        ? `${alert.discountToMOS.toFixed(1)}% OFF MOS`
                        : `${Math.abs(alert.discountToMOS).toFixed(1)}% ABOVE MOS`}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No active price alerts.</p>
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
