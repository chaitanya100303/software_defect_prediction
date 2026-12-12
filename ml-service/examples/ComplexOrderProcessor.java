import java.util.List;

/**
 * Complex Java order processor with nested loops and branching.
 */
public class ComplexOrderProcessor {
    public int processBatch(List<Integer> amounts, boolean express, int limit) {
        if (amounts == null || limit <= 0) {
            return -1;
        }
        int total = 0;
        for (int i = 0; i < amounts.size(); i++) {
            Integer val = amounts.get(i);
            if (val == null || val <= 0) {
                continue;
            }
            if (express && (val > limit || val % 2 == 0)) {
                total += val * 2;
            } else if (!express && val <= limit) {
                total += val;
            } else {
                total += limit;
            }
            if (total > limit * 10) {
                break;
            }
        }
        return total;
    }
}
