import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

const status404 = new Counter('status_404');
const status429 = new Counter('status_429');
const status500 = new Counter('status_500');
const status503 = new Counter('status_503');
const statusOther = new Counter('status_other');

export const options = {
    vus: 200,
    duration: '30s',
};

const BASE_URL =
    'http://k8s-smartretailx-576b2e2fd1-1136982182.ap-south-1.elb.amazonaws.com';

export default function () {
    const res = http.get(
        `${BASE_URL}/api/v1/products/test-001`,
        { timeout: '10s' }
    );

    const passed = check(res, {
        'status is 200': (r) => r.status === 200,
    });

    if (!passed) {
        if (res.status === 404) status404.add(1);
        else if (res.status === 429) status429.add(1);
        else if (res.status === 500) status500.add(1);
        else if (res.status === 503) status503.add(1);
        else {
            statusOther.add(1);
            // Print sample failures for diagnosis
            console.log(`FAIL: status=${res.status} body=${res.body ? res.body.substring(0, 200) : '(empty)'}`);
        }
    }

    sleep(1);
}
