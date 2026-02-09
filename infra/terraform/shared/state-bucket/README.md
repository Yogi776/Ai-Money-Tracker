# Terraform State Bucket Bootstrap

This module creates the S3 bucket and DynamoDB table required for Terraform remote state management.

## Usage

This should be deployed **first** before deploying any environments:

```bash
cd shared/state-bucket
terraform init
terraform plan
terraform apply
```

## Resources Created

- S3 bucket for storing Terraform state files
- DynamoDB table for state locking
- Versioning and encryption enabled on the bucket
- Public access blocked

## Important Notes

- The bucket name must be globally unique
- The DynamoDB table uses pay-per-request billing
- State files are encrypted at rest
- Old versions are automatically cleaned up after 90 days
