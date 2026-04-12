"use client";

import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, doc, getDoc } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import {
  calculateRuleOneMetrics
} from "@/lib/rule-one";
import { cn } from "@/lib/utils";
import { PriceAlert } from "@/lib/types";
import { getPortfolio } from "./portfolio/actions";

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

    // Use mock data if mock auth is enabled to avoid Firestore issues in sandbox
    if (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true') {
      const mockWatchlist = [
        { ticker: 'AAPL', currentPrice: 90, eps: 6.5, growthRate: 0.15, historicalHighPE: 30 },
        { ticker: 'MSFT', currentPrice: 115, eps: 11.5, growthRate: 0.12, historicalHighPE: 35 },
        { ticker: 'TSLA', currentPrice: 170, eps: 3.5, growthRate: 0.20, historicalHighPE: 50 }
      ];

      const targetMOS = 50;
      let wonderfulCount = 0;
      const newAlerts: PriceAlert[] = [];

      mockWatchlist.forEach(data => {
        const metrics = calculateRuleOneMetrics(
          data.ticker,
          data.currentPrice,
          data.eps,
          data.growthRate,
          data.historicalHighPE,
          targetMOS
        );

        if (metrics.isWonderful) {
          wonderfulCount++;
          newAlerts.push({
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            mosPrice: metrics.mosPrice,
            type: 'BUY_NOW',
            discount: metrics.discount
          });
        } else if (data.currentPrice <= metrics.mosPrice * 1.1) {
          newAlerts.push({
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            mosPrice: metrics.mosPrice,
            type: 'NEAR_MOS',
            discount: metrics.discount
          });
        }
      });

      // Sort alerts: BUY_NOW first, then by discount
      newAlerts.sort((a, b) => {
        if (a.type === b.type) return b.discount - a.discount;
        return a.type === 'BUY_NOW' ? -1 : 1;
      });

      setAlerts(newAlerts);

      const portfolioData = await getPortfolio();

      setStats({
        wonderful: wonderfulCount,
        watchlist: mockWatchlist.length,
        portfolioValue: portfolioData.totalValue
      });
      setLoading(false);
      return;
    }

    try {
      // Fetch user settings
      const settingsRef = doc(db, "users", user.uid, "settings", "profile");
      const settingsSnap = await getDoc(settingsRef);
      const targetMOS = settingsSnap.exists() ? settingsSnap.data().targetMOS : 50;

      const q = query(collection(db, "users", user.uid, "watchlist"));
      const querySnapshot = await getDocs(q);
      const watchlistCount = querySnapshot.docs.length;

      let wonderfulCount = 0;
      const newAlerts: PriceAlert[] = [];

      querySnapshot.docs.forEach(doc => {
        const data = doc.data();
        const metrics = calculateRuleOneMetrics(
          data.ticker,
          data.currentPrice,
          data.eps,
          data.growthRate,
          data.historicalHighPE,
          targetMOS
        );

        if (metrics.isWonderful) {
          wonderfulCount++;
          newAlerts.push({
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            mosPrice: metrics.mosPrice,
            type: 'BUY_NOW',
            discount: metrics.discount
          });
        } else if (data.currentPrice <= metrics.mosPrice * 1.1) {
          newAlerts.push({
            ticker: data.ticker,
            currentPrice: data.currentPrice,
            mosPrice: metrics.mosPrice,
            type: 'NEAR_MOS',
            discount: metrics.discount
          });
        }
      });

      // Sort alerts: BUY_NOW first, then by discount
      newAlerts.sort((a, b) => {
        if (a.type === b.type) return b.discount - a.discount;
        return a.type === 'BUY_NOW' ? -1 : 1;
      });

      setAlerts(newAlerts);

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

      {/* Price Alerts Section */}
      {alerts.length > 0 && (
        <section className="space-y-4">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Price Alerts</h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {alerts.slice(0, 4).map((alert) => (
              <div key={alert.ticker} className={cn(
                "p-4 rounded-xl border flex flex-col justify-between space-y-2 transition-all hover:scale-[1.02]",
                alert.type === 'BUY_NOW'
                  ? "bg-green-500/10 border-green-500/50"
                  : "bg-amber-500/10 border-amber-500/50"
              )}>
                <div className="flex justify-between items-start">
                  <span className="font-black text-xl">{alert.ticker}</span>
                  <span className={cn(
                    "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase",
                    alert.type === 'BUY_NOW' ? "bg-green-500 text-green-950" : "bg-amber-500 text-amber-950"
                  )}>
                    {alert.type === 'BUY_NOW' ? 'Buy Now' : 'Near MOS'}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Current: <span className="text-foreground font-bold">${alert.currentPrice}</span></p>
                  <p className="text-xs text-muted-foreground">Target MOS: <span className="text-foreground font-bold">${alert.mosPrice.toFixed(2)}</span></p>
                </div>
                <div className="pt-2 border-t border-white/5">
                  <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                    {alert.discount > 0 ? `${alert.discount.toFixed(1)}% Discount` : 'Above Sticker'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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
