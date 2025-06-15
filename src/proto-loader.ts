import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import path from 'path';
import fs from 'fs';

export interface ProtoServiceDefinition {
  [methodName: string]: grpc.MethodDefinition<any, any>;
}

export interface FileSystemInterface {
  existsSync(path: string): boolean;
  readdirSync(path: string): string[];
}

export class DefaultFileSystem implements FileSystemInterface {
  existsSync(path: string): boolean {
    return fs.existsSync(path);
  }

  readdirSync(path: string): string[] {
    return fs.readdirSync(path) as string[];
  }
}

export const DEFAULT_PROTOS_DIR = './protos';

export class ProtoFileLoader {
  private protosDir: string;
  private fileSystem: FileSystemInterface;

  constructor(protosDir?: string, fileSystem?: FileSystemInterface) {
    this.protosDir = protosDir || process.env.GRPC_PROTOS_DIR || DEFAULT_PROTOS_DIR;
    this.fileSystem = fileSystem || new DefaultFileSystem();
  }

  loadAllProtoFiles(protosDir?: string): { serviceName: string; serviceDefinition: ProtoServiceDefinition }[] {
    const targetDir = protosDir || this.protosDir;
    
    if (!this.fileSystem.existsSync(targetDir)) {
      console.error(`Protos directory not found: ${targetDir}`);
      return [];
    }

    const protoFiles = this.fileSystem.readdirSync(targetDir)
      .filter(file => file.endsWith('.proto'))
      .map(file => path.join(targetDir, file));

    console.log(`Found ${protoFiles.length} proto files:`, protoFiles);

    const services: { serviceName: string; serviceDefinition: ProtoServiceDefinition }[] = [];

    protoFiles.forEach((protoPath) => {
      const fileServices = this.loadProtoFile(protoPath);
      services.push(...fileServices);
    });

    return services;
  }

  private loadProtoFile(protoPath: string): { serviceName: string; serviceDefinition: ProtoServiceDefinition }[] {
    console.log(`Loading proto file: ${protoPath}`);
    
    const packageDefinition = protoLoader.loadSync(protoPath, {
      keepCase: false,
      longs: String,
      enums: String,
      defaults: true,
      oneofs: true,
    });

    const protoDescriptor = grpc.loadPackageDefinition(packageDefinition);
    const services: { serviceName: string; serviceDefinition: ProtoServiceDefinition }[] = [];

    Object.keys(protoDescriptor).forEach((packageName) => {
      const packageObj = protoDescriptor[packageName] as Record<string, any>;
      
      if (packageObj && typeof packageObj === 'object') {
        Object.keys(packageObj).forEach((serviceName) => {
          const service = packageObj[serviceName] as { service?: ProtoServiceDefinition };
          if (service?.service) {
            const fullServiceName = `${packageName}.${serviceName}`;
            console.log(`Loading service: ${fullServiceName}`);
            
            services.push({
              serviceName: fullServiceName,
              serviceDefinition: service.service
            });
          }
        });
      }
    });

    return services;
  }
}