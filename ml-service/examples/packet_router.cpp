#include <vector>

// Complex C++ packet router with nested control flow and early exits
int route_packets(const std::vector<int>& sizes, int mtu, bool strict) {
    int routed = 0;
    for (size_t i = 0; i < sizes.size(); ++i) {
        int s = sizes[i];
        if (s <= 0) {
            continue;
        }
        if (strict && (s > mtu || s % 4 != 0)) {
            if (s > mtu * 2) {
                break;
            }
            continue;
        }
        switch (s % 3) {
            case 0:
                routed += s;
                break;
            case 1:
                routed += s + 1;
                break;
            default:
                routed += 1;
                break;
        }
    }
    return routed;
}
