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
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    if (!user) {
      if (process.env.NEXT_PUBLIC_MOCK_AUTH !== 'true') {
        setLoading(false);
        return;
      }
    }
    try {
      if (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true') {
        // Provide mock watchlist and alerts for verification
        setStats(prev => ({
          ...prev,
          wonderful: 1,
          watchlist: 2
        }));
        setPriceAlerts([
          { ticker: "AAPL", currentPrice: 150.00, mosPrice: 160.00, type: 'BUY_NOW' },
          { ticker: "MSFT", currentPrice: 310.00, mosPrice: 300.00, type: 'NEAR_MOS' }
        ]);

        const portfolioData = await getPortfolio();
        setStats(prev => ({ ...prev, portfolioValue: portfolioData.totalValue }));
        setLoading(false);
        return;
      }

      // Fetch user settings
      const settingsRef = doc(db, "users", user!.uid, "settings", "profile");
      const settingsSnap = await getDoc(settingsRef);
      const targetMOS = settingsSnap.exists() ? settingsSnap.data().targetMOS : 50;

      const q = query(collection(db, "users", user!.uid, "watchlist"));
      const querySnapshot = await getDocs(q);
      const watchlistCount = querySnapshot.docs.length;

      let wonderfulCount = 0;
      const alerts: PriceAlert[] = [];

      querySnapshot.docs.forEach(doc => {
        const data = doc.data();
        const futurePE = estimateFuturePE(data.growthRate, data.historicalHighPE);
        const stickerPrice = calculateStickerPrice(data.eps, data.growthRate, futurePE);
        const mosPrice = calculateMOSPrice(stickerPrice, targetMOS);

        if (data.currentPrice <= mosPrice) {
          wonderfulCount++;
          alerts.push({
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            mosPrice: mosPrice,
            type: 'BUY_NOW'
          });
        } else if (data.currentPrice <= mosPrice * 1.1) {
          alerts.push({
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            mosPrice: mosPrice,
            type: 'NEAR_MOS'
          });
        }
      });

      // Sort alerts: BUY_NOW first
      alerts.sort((a, b) => {
        if (a.type === 'BUY_NOW' && b.type !== 'BUY_NOW') return -1;
        if (a.type !== 'BUY_NOW' && b.type === 'BUY_NOW') return 1;
        return 0;
      });
      setPriceAlerts(alerts);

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

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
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
        <div className="p-6 bg-card border border-border rounded-2xl shadow-sm lg:col-span-2">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Portfolio Value</h3>
          <p className="text-4xl font-bold mt-2">
            {loading ? "..." : `$${stats.portfolioValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </p>
        </div>
      </div>

      {priceAlerts.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-[0.2em]">Price Alerts</h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {priceAlerts.map((alert) => (
              <div
                key={alert.ticker}
                className={cn(
                  "p-4 border rounded-2xl flex items-center justify-between transition-all hover:scale-[1.02]",
                  alert.type === 'BUY_NOW'
                    ? "bg-green-500/10 border-green-500/20"
                    : "bg-orange-500/10 border-orange-500/20"
                )}
              >
                <div>
                  <h4 className="font-black text-lg">{alert.ticker}</h4>
                  <p className="text-xs text-muted-foreground">
                    Price: <span className="font-bold text-foreground">${alert.currentPrice.toFixed(2)}</span>
                  </p>
                </div>
                <div className="text-right">
                  <span className={cn(
                    "text-[10px] font-black px-2 py-1 rounded-full uppercase tracking-tighter",
                    alert.type === 'BUY_NOW' ? "bg-green-500 text-green-950" : "bg-orange-500 text-orange-950"
                  )}>
                    {alert.type === 'BUY_NOW' ? 'BUY NOW' : 'NEAR MOS'}
                  </span>
                  <p className="text-[10px] text-muted-foreground mt-1 font-bold">
                    MOS: ${alert.mosPrice.toFixed(2)}
                  </p>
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
