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

  const loadData = useCallback(async () => {
    if (!user && process.env.NEXT_PUBLIC_MOCK_AUTH !== 'true') {
      setLoading(false);
      return;
    }

    try {
      let targetMOS = 50;
      let watchlistCount = 0;
      let wonderfulCount = 0;
      let alerts: PriceAlert[] = [];
      let portfolioValue = 0;

      if (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true') {
        // Mock data for faster dev/verification
        targetMOS = 50;
        watchlistCount = 3;
        wonderfulCount = 1;
        alerts = [
          { ticker: 'AAPL', currentPrice: 150, mosPrice: 160, status: 'BUY_NOW', discount: 6.25 },
          { ticker: 'MSFT', currentPrice: 310, mosPrice: 300, status: 'NEAR_MOS', discount: -3.33 }
        ];
        portfolioValue = 25000.50;
      } else if (user) {
        // Fetch real data from Firestore
        const settingsRef = doc(db, "users", user.uid, "settings", "profile");
        const settingsSnap = await getDoc(settingsRef);
        targetMOS = settingsSnap.exists() ? settingsSnap.data().targetMOS : 50;

        const q = query(collection(db, "users", user.uid, "watchlist"));
        const querySnapshot = await getDocs(q);
        watchlistCount = querySnapshot.docs.length;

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
              status: 'BUY_NOW',
              discount: ((mosPrice - data.currentPrice) / mosPrice) * 100
            });
          } else if (data.currentPrice <= mosPrice * 1.1) {
            alerts.push({
              ticker: data.ticker,
              currentPrice: data.currentPrice,
              mosPrice: mosPrice,
              status: 'NEAR_MOS',
              discount: ((mosPrice - data.currentPrice) / mosPrice) * 100
            });
          }
        });

        // Sort alerts: BUY_NOW first, then by discount percentage
        alerts.sort((a, b) => {
          if (a.status === b.status) return b.discount - a.discount;
          return a.status === 'BUY_NOW' ? -1 : 1;
        });

        // Fetch portfolio value
        const portfolioData = await getPortfolio();
        portfolioValue = portfolioData.totalValue;
      }

      setPriceAlerts(alerts.slice(0, 5));
      setStats({
        wonderful: wonderfulCount,
        watchlist: watchlistCount,
        portfolioValue: portfolioValue
      });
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

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 p-6 bg-card border border-border rounded-2xl">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Price Alerts</h3>
            <span className="text-[10px] font-bold bg-accent/10 text-accent px-2 py-1 rounded-full uppercase">Opportunity Finder</span>
          </div>

          <div className="space-y-4">
            {loading ? (
              <div className="animate-pulse space-y-4">
                {[1, 2, 3].map(i => <div key={i} className="h-16 bg-slate-800/50 rounded-xl" />)}
              </div>
            ) : priceAlerts.length > 0 ? (
              priceAlerts.map((alert) => (
                <div key={alert.ticker} className="flex items-center justify-between p-4 bg-slate-900/50 border border-border rounded-xl hover:border-accent/30 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-10 h-10 rounded-lg flex items-center justify-center font-black text-xs",
                      alert.status === 'BUY_NOW' ? "bg-green-500/20 text-green-500" : "bg-orange-500/20 text-orange-500"
                    )}>
                      {alert.ticker}
                    </div>
                    <div>
                      <p className="text-sm font-bold">{alert.status === 'BUY_NOW' ? 'Strong Buy' : 'Approaching MOS'}</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-tight">
                        Price: ${alert.currentPrice.toFixed(2)} · MOS: ${alert.mosPrice.toFixed(2)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={cn(
                      "text-sm font-black",
                      alert.status === 'BUY_NOW' ? "text-green-500" : "text-orange-500"
                    )}>
                      {alert.discount > 0 ? `${alert.discount.toFixed(1)}% OFF` : 'NEAR'}
                    </p>
                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-tighter">Margin of Safety</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center">
                <p className="text-sm text-muted-foreground italic">No immediate buy opportunities found in your watchlist.</p>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="p-6 bg-card border border-border rounded-2xl flex-1">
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
    </div>
  );
}
