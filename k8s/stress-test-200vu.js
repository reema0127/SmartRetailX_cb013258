import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
    vus: 200,
    duration: '2m',
};

const BASE_URL =
    'http://k8s-smartretailx-576b2e2fd1-1136982182.ap-south-1.elb.amazonaws.com';

export default function () {
    const res = http.get(
        `${BASE_URL}/api/v1/products/test-001`,
        { timeout: '10s' }
    );

    check(res, {
        'status is 200': (r) => r.status === 200,
    });

    sleep(1);
}
