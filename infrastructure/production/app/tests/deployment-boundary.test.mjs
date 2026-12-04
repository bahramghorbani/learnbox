import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const appInfrastructure = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repositoryRoot = resolve(appInfrastructure, '../../..');

function renderedCompose(environmentOverrides = {}) {
  return JSON.parse(
    execFileSync(
      'docker',
      [
        'compose',
        '--env-file',
        'app.env.example',
        '--file',
        'compose.yaml',
        'config',
        '--format',
        'json',
      ],
      {
        cwd: appInfrastructure,
        encoding: 'utf8',
        env: { ...process.env, ...environmentOverrides },
      },
    ),
  );
}

test('learner app renders as one isolated service on the shared edge network', () => {
  const configuration = renderedCompose();

  assert.deepEqual(Object.keys(configuration.services), ['learner-app']);
  assert.equal(configuration.services['learner-app'].ports, undefined);
  assert.deepEqual(configuration.services['learner-app'].networks, { edge: null });
  assert.equal(configuration.networks.edge.external, true);
  assert.equal(configuration.networks.edge.name, 'learnbox-edge');
});

test('only the learner app receives OTP, database, session and private-media configuration', () => {
  const configuration = renderedCompose();
  const environment = configuration.services['learner-app'].environment;

  assert.equal(environment.NODE_ENV, 'production');
  assert.equal(environment.SMS_IR_ENABLED, 'false');
  assert.equal(environment.SMS_IR_TEMPLATE_ID, '495140');
  assert.equal(environment.SMS_IR_CODE_PARAMETER_NAME, 'OTP');
  assert.equal(environment.LEARNBOX_PRIVATE_MEDIA_ATTACHMENT_ENABLED, 'false');
  assert.match(environment.DATABASE_URL, /^postgresql:\/\//);
  assert.ok(!JSON.stringify(configuration).includes('learnbox-website'));
});

test('temporary subscription access is a default-off runtime gate, not a public build switch', () => {
  const flag = 'LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED';
  const service = renderedCompose({ [flag]: '' }).services['learner-app'];
  assert.equal(service.environment[flag], 'false');
  assert.equal(service.build.args[flag], undefined);
  assert.equal(
    renderedCompose({ [flag]: 'true' }).services['learner-app'].environment[flag],
    'true',
  );
  assert.match(
    readFileSync(resolve(appInfrastructure, 'app.env.example'), 'utf8'),
    /^LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED=false$/m,
  );
});

test('the server app environment file cannot enter source control', () => {
  assert.doesNotThrow(() =>
    execFileSync('git', ['check-ignore', '--quiet', 'infrastructure/production/app/app.env'], {
      cwd: repositoryRoot,
    }),
  );
});

test('the Dockerfile guards and links the API migration runner dependencies', () => {
  const dockerfile = readFileSync(resolve(appInfrastructure, 'Dockerfile'), 'utf8');

  assert.match(dockerfile, /test ! -e apps\/api\/node_modules/);
  assert.match(dockerfile, /ln -s \.\.\/website\/node_modules apps\/api\/node_modules/);
  assert.match(dockerfile, /test -e apps\/api\/node_modules\/pg\/package\.json/);
});

test('every LB-B35 CP4/CP5/CP7 server flag is reachable in the image and defaults to off', () => {
  const configuration = renderedCompose();
  const service = configuration.services['learner-app'];
  for (const flag of [
    'LEARNBOX_TZ_PERSIST',
    'LEARNBOX_QUEUE_QUARANTINE',
    'LEARNBOX_SERVER_SESSION_PLAN',
    'LEARNBOX_BINARY_REVIEW',
    'LEARNBOX_TODAY_WORKLOAD',
    'LEARNBOX_SCHEDULER_V2',
  ]) {
    assert.equal(
      service.environment[flag],
      'false',
      `${flag} must be passed to the container, off`,
    );
  }
});

// Client flags are inlined at build time: they must be build args, not runtime env, and the value
// declared here IS the released learner behaviour. v1.2.2 activates four (their server halves are
// already live in Production); BINARY_REVIEW_UI is already live and is supplied explicitly by the
// deploy build, so its repository default stays off rather than being relied upon.
test('the client flag matrix is wired as build args with the released values', () => {
  const service = renderedCompose().services['learner-app'];
  const dockerfile = readFileSync(resolve(appInfrastructure, 'Dockerfile'), 'utf8');
  const released = {
    NEXT_PUBLIC_LEARNBOX_QUEUE_QUARANTINE: 'true',
    NEXT_PUBLIC_LEARNBOX_SERVER_SESSION_PLAN: 'true',
    NEXT_PUBLIC_LEARNBOX_GOAL_UX_REMOVED: 'true',
    NEXT_PUBLIC_LEARNBOX_SESSION_EXPIRY_UX: 'true',
    NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI: 'false',
    NEXT_PUBLIC_LEARNBOX_SUPPORT_TICKETS_ENABLED: 'false',
    NEXT_PUBLIC_LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED: 'false',
  };

  for (const [flag, value] of Object.entries(released)) {
    assert.equal(service.build.args[flag], value, `${flag} must be a build arg = ${value}`);
    assert.match(dockerfile, new RegExp(`ARG ${flag}=${value}`));
    assert.match(dockerfile, new RegExp(`ENV ${flag}=\\$${flag}`));
  }
});

test('the support-ticket Profile entry needs both an explicit public build flag and a server gate', () => {
  const service = renderedCompose().services['learner-app'];
  const dockerfile = readFileSync(resolve(appInfrastructure, 'Dockerfile'), 'utf8');
  const releaseMatrix = readFileSync(resolve(appInfrastructure, 'release-build.env'), 'utf8');
  const buildScript = readFileSync(
    resolve(repositoryRoot, 'infrastructure/production/admin/build-admin-image.sh'),
    'utf8',
  );

  assert.equal(service.build.args.NEXT_PUBLIC_LEARNBOX_SUPPORT_TICKETS_ENABLED, 'false');
  assert.equal(service.environment.WEB_LEARNER_SUPPORT_TICKETS_ENABLED, 'false');
  assert.match(dockerfile, /ARG NEXT_PUBLIC_LEARNBOX_SUPPORT_TICKETS_ENABLED=false/);
  assert.match(
    dockerfile,
    /ENV NEXT_PUBLIC_LEARNBOX_SUPPORT_TICKETS_ENABLED=\$NEXT_PUBLIC_LEARNBOX_SUPPORT_TICKETS_ENABLED/,
  );
  assert.match(releaseMatrix, /^NEXT_PUBLIC_LEARNBOX_SUPPORT_TICKETS_ENABLED=true$/m);
  assert.match(buildScript, /SUPPORT_TICKETS_ENABLED/);
});

test('the native subscription entry is a build flag; the server gates stay runtime and default off', () => {
  const service = renderedCompose().services['learner-app'];
  const releaseMatrix = readFileSync(resolve(appInfrastructure, 'release-build.env'), 'utf8');
  assert.equal(service.build.args.NEXT_PUBLIC_LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED, 'false');
  assert.match(releaseMatrix, /^NEXT_PUBLIC_LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED=true$/m);
  assert.equal(service.environment.LEARNBOX_SUBSCRIPTION_SALES_ENABLED, 'false');
  assert.equal(service.environment.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED, 'false');
  assert.equal(service.environment.LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED, undefined);
});

test('release builds carry the daily-reminder push key and the build refuses to run without it', () => {
  const env = readFileSync(resolve(appInfrastructure, 'release-build.env'), 'utf8');
  assert.match(env, /^NEXT_PUBLIC_VAPID_PUBLIC_KEY=B[A-Za-z0-9_-]{86}$/m);
  const build = readFileSync(
    resolve(repositoryRoot, 'infrastructure/production/admin/build-admin-image.sh'),
    'utf8',
  );
  assert.match(build, /unset NEXT_PUBLIC_VAPID_PUBLIC_KEY/);
  assert.match(build, /reminder push key is inlined in the client bundle/);
});
