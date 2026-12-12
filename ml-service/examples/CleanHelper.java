/**
 * Clean single-purpose Java utility with low cyclomatic complexity.
 */
public class CleanHelper {
    public static String normalizeTag(String rawTag) {
        if (rawTag == null) {
            return "default";
        }
        return rawTag.trim().toLowerCase();
    }
}
