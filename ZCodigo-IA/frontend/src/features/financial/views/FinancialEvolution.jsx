import FinancialEvolutionChart from "../components/charts/FinancialEvolutionChart.jsx";
export default function FinancialEvolution({ period, refreshKey=0, accountId="" }) {
  return <FinancialEvolutionChart period={period} refreshKey={refreshKey} accountId={accountId}/>;
}
