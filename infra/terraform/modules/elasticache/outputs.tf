output "redis_endpoint" {
  description = "Redis primary endpoint"
  value       = var.enable_replication ? aws_elasticache_replication_group.main[0].configuration_endpoint_address : aws_elasticache_cluster.main[0].cache_nodes[0].address
}

output "redis_port" {
  description = "Redis port"
  value       = var.enable_replication ? aws_elasticache_replication_group.main[0].port : aws_elasticache_cluster.main[0].port
}

output "redis_reader_endpoint" {
  description = "Redis reader endpoint (for replication groups)"
  value       = var.enable_replication ? aws_elasticache_replication_group.main[0].reader_endpoint_address : null
}

output "redis_replication_group_id" {
  description = "ID of the replication group (if replication enabled)"
  value       = var.enable_replication ? aws_elasticache_replication_group.main[0].id : null
}

output "redis_cluster_id" {
  description = "ID of the cluster (if single node)"
  value       = var.enable_replication ? null : aws_elasticache_cluster.main[0].id
}

output "redis_url" {
  description = "Complete Redis URL"
  value       = var.auth_token != null ? "redis://:${var.auth_token}@${var.enable_replication ? aws_elasticache_replication_group.main[0].configuration_endpoint_address : aws_elasticache_cluster.main[0].cache_nodes[0].address}:${var.enable_replication ? aws_elasticache_replication_group.main[0].port : aws_elasticache_cluster.main[0].port}" : "redis://${var.enable_replication ? aws_elasticache_replication_group.main[0].configuration_endpoint_address : aws_elasticache_cluster.main[0].cache_nodes[0].address}:${var.enable_replication ? aws_elasticache_replication_group.main[0].port : aws_elasticache_cluster.main[0].port}"
  sensitive   = var.auth_token != null
}
