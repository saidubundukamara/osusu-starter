/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/osusu.json`.
 */
export type Osusu = {
  "address": "8Q359kueHNzFR18aTqQxXpa6UXmXqYBxypjvhoz3MAp7",
  "metadata": {
    "name": "osusu",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "instructions": [
    {
      "name": "contribute",
      "discriminator": [
        82,
        33,
        68,
        131,
        32,
        0,
        205,
        95
      ],
      "accounts": [
        {
          "name": "member",
          "writable": true,
          "signer": true
        },
        {
          "name": "group",
          "writable": true
        },
        {
          "name": "groupVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "initializeGroup",
      "discriminator": [
        191,
        73,
        34,
        229,
        233,
        213,
        189,
        173
      ],
      "accounts": [
        {
          "name": "group",
          "writable": true,
          "signer": true
        },
        {
          "name": "groupVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "members",
          "type": {
            "vec": "pubkey"
          }
        },
        {
          "name": "contributionAmount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "payout",
      "discriminator": [
        149,
        140,
        194,
        236,
        174,
        189,
        6,
        239
      ],
      "accounts": [
        {
          "name": "group",
          "writable": true
        },
        {
          "name": "groupVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "recipient",
          "writable": true
        },
        {
          "name": "authority",
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    }
  ],
  "accounts": [
    {
      "name": "osusuGroup",
      "discriminator": [
        34,
        235,
        41,
        44,
        64,
        142,
        88,
        115
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "notMember",
      "msg": "You are not a member of this Osusu group."
    },
    {
      "code": 6001,
      "name": "invalidRecipient",
      "msg": "This person is not the next person in the payout order."
    },
    {
      "code": 6002,
      "name": "nothingToPayout",
      "msg": "No SOL in the vault to payout."
    }
  ],
  "types": [
    {
      "name": "osusuGroup",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "members",
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "contributionAmount",
            "type": "u64"
          },
          {
            "name": "totalContributed",
            "type": "u64"
          },
          {
            "name": "nextPayoutIndex",
            "type": "u32"
          }
        ]
      }
    }
  ]
};
