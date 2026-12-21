package com.example.claim.claims;

import com.example.claim.policies.Policy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * Rule-based triage: each red flag adds points and a reason staff can read.
 * Pure function so the rules are easy to test and tune in one place.
 */
public final class Triage {

    static final int HIGH_PRIORITY_SCORE = 50;

    public record Result(int score, List<String> reasons) {
        public String priority() {
            return score >= HIGH_PRIORITY_SCORE ? "HIGH" : "NORMAL";
        }
    }

    private Triage() {}

    /**
     * @param policy             null for claims filed before policies existed; policy-based rules are then skipped
     * @param incidentDate       null for claims filed before incident dates were captured
     * @param priorClaimsOnPolicy other claims on the same policy in the 12 months before this one
     */
    public static Result score(Policy policy, LocalDate incidentDate, LocalDate reportedDate,
                               long priorClaimsOnPolicy, BigDecimal reserve) {
        int score = 0;
        List<String> reasons = new ArrayList<>();

        if (policy != null && incidentDate != null) {
            long daysIntoPolicy = ChronoUnit.DAYS.between(policy.getEffectiveFrom(), incidentDate);
            if (daysIntoPolicy <= 30) {
                score += 30;
                reasons.add("Incident " + daysIntoPolicy + " days after policy start (+30)");
            }
        }

        if (incidentDate != null) {
            long reportingDelay = ChronoUnit.DAYS.between(incidentDate, reportedDate);
            if (reportingDelay > 30) {
                score += 20;
                reasons.add("Reported " + reportingDelay + " days after incident (+20)");
            }
        }

        if (priorClaimsOnPolicy > 0) {
            int points = (int) Math.min(45, 15 * priorClaimsOnPolicy);
            score += points;
            reasons.add(priorClaimsOnPolicy + " other claim(s) on this policy in 12 months (+" + points + ")");
        }

        if (policy != null && reserve != null && reserve.signum() > 0) {
            // Compare exactly (2 x reserve >= sum insured); rounding the ratio first would flag 49.9999%.
            if (reserve.multiply(BigDecimal.TWO).compareTo(policy.getSumInsured()) >= 0) {
                BigDecimal percent = reserve.multiply(BigDecimal.valueOf(100))
                    .divide(policy.getSumInsured(), 0, java.math.RoundingMode.DOWN);
                score += 30;
                reasons.add("Reserve is " + percent + "% of sum insured (+30)");
            }
        }

        return new Result(score, List.copyOf(reasons));
    }
}
