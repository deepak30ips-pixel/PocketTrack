import BalanceCard from "@/components/balance-card";
import BudgetCard from "@/components/budget-card";
import DashboardStats from "@/components/dashboard-stats";
import Sidebar from "@/components/sidebar";
import SpendingChart from "@/components/spending-chart";
import Topbar from "@/components/topbar";
import TransactionsList from "@/components/transactions-list";

export default function Home() {
  return (
    <div className="min-h-screen lg:pl-72">
      <Sidebar />

      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <Topbar />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <BalanceCard className="lg:col-span-2" />
          <BudgetCard />
        </div>

        <DashboardStats />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <SpendingChart className="lg:col-span-2" />
          <TransactionsList />
        </div>
      </main>
    </div>
  );
}
