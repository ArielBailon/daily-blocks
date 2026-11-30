// Prints a fresh VAPID key pair for the environment: `npm run push:vapid`.
// Changing the keys invalidates existing subscriptions (devices must re-enable).
import { generateVAPIDKeys } from "web-push";

const { publicKey, privateKey } = generateVAPIDKeys();
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
