variable "project_name" {
  description = "Name of the project used for resource naming and tagging"
  type        = string
  default     = "aws-shorts"
}

variable "environment" {
  description = "Deployment environment (e.g. dev, staging, prod)"
  type        = string
  default     = "dev"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "db_name" {
  description = "Name of the PostgreSQL database"
  type        = string
  default     = "awsshorts"
}

variable "db_master_username" {
  description = "Master username for the Aurora PostgreSQL cluster"
  type        = string
  default     = "dbadmin"
}

variable "min_acu" {
  description = "Minimum Aurora Capacity Units for Serverless v2 scaling"
  type        = number
  default     = 0.5
}

variable "max_acu" {
  description = "Maximum Aurora Capacity Units for Serverless v2 scaling"
  type        = number
  default     = 4
}
