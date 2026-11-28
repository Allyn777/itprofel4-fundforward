export const CO_MAKER_THRESHOLD = 10_000;

export type CoMakerRequest = {
  id: string;
  loan_id: string;
  applicant_name: string;
  co_maker_name: string;
  principal: number;
  total_payable: number;
  term_months: number;
  purpose: string;
  status: "pending" | "accepted" | "declined";
  loan_status: string;
  incoming: boolean;
};

export function coMakerError(code?: string) {
  switch (code) {
    case "FC001": return "This co-maker is not eligible. Use the registered email of another verified borrower with a fully paid, on-time loan history and no conflicting loan or co-maker commitment.";
    case "FC002": return "Enter a co-maker’s registered email for a loan above ₱10,000.";
    case "FC003": return "The co-maker must accept the invitation before this loan can be approved.";
    case "FC004": return "This co-maker request can no longer be changed. Refresh the page and check the loan status.";
    case "FC005": return "You can apply for a loan after your current co-maker commitment ends.";
    default: return undefined;
  }
}
