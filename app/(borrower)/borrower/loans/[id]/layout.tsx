import { LoanCoMaker } from "@/components/loan-co-maker";

export default async function BorrowerLoanLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return <>{children}<LoanCoMaker id={(await params).id} role="borrower" /></>;
}
