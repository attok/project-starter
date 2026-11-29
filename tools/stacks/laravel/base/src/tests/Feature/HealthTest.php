<?php

namespace Tests\Feature;

use Tests\TestCase;

class HealthTest extends TestCase
{
    /** TC-health-1: health endpoint /up returns 200 */
    public function test_health_endpoint_returns_ok(): void
    {
        $this->get('/up')->assertStatus(200);
    }
}
